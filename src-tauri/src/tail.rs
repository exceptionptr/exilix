//! Follows a growing log file the way `tail -F` does.
//!
//! [`LogTail::poll`] is synchronous and holds no timers, so tests drive it
//! step by step. [`spawn`] runs it on a thread, and starting a new tail stops
//! the previous one.

use std::fs::{self, File};
use std::io::{self, Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::sync::atomic::{AtomicU64, Ordering};
use std::thread;
use std::time::{Duration, Instant};

/// Identity of the file behind a path, to notice when it is replaced.
#[derive(Clone, Copy, Debug, PartialEq)]
struct FileId(u64, u64);

fn file_id(meta: &fs::Metadata) -> FileId {
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        FileId(meta.dev(), meta.ino())
    }
    #[cfg(not(unix))]
    {
        let _ = meta;
        FileId(0, 0)
    }
}

pub struct LogTail {
    path: PathBuf,
    file: Option<(File, FileId)>,
    pos: u64,
    partial: Vec<u8>,
}

impl LogTail {
    /// Opens `path` and starts after its current end, so old lines are not
    /// replayed.
    pub fn open_at_end(path: impl Into<PathBuf>) -> io::Result<Self> {
        let path = path.into();
        let file = File::open(&path)?;
        let meta = file.metadata()?;
        Ok(Self {
            pos: meta.len(),
            file: Some((file, file_id(&meta))),
            path,
            partial: Vec::new(),
        })
    }

    pub fn path(&self) -> &Path {
        &self.path
    }

    /// Returns the complete lines written since the last poll, without line
    /// endings. A line without its `\n` yet is kept until it is finished.
    ///
    /// - Truncated file (size below the read position): read again from the
    ///   start.
    /// - Replaced file (deleted and recreated, or rotated): open the new
    ///   file and read it from the start.
    /// - Missing file: return nothing and try again on the next poll.
    pub fn poll(&mut self) -> io::Result<Vec<String>> {
        let meta = match fs::metadata(&self.path) {
            Ok(meta) => meta,
            Err(e) if e.kind() == io::ErrorKind::NotFound => {
                self.file = None;
                return Ok(Vec::new());
            }
            Err(e) => return Err(e),
        };
        let id = file_id(&meta);

        let replaced = !matches!(&self.file, Some((_, current)) if *current == id);
        if replaced {
            self.file = Some((File::open(&self.path)?, id));
            self.restart();
        } else if meta.len() < self.pos {
            self.restart();
        }

        let Some((file, _)) = self.file.as_mut() else {
            return Ok(Vec::new());
        };
        if meta.len() == self.pos {
            return Ok(Vec::new());
        }

        file.seek(SeekFrom::Start(self.pos))?;
        let mut chunk = Vec::new();
        let read = file.take(meta.len() - self.pos).read_to_end(&mut chunk)?;
        self.pos += read as u64;
        self.partial.extend_from_slice(&chunk);

        let Some(last_newline) = self.partial.iter().rposition(|&b| b == b'\n') else {
            return Ok(Vec::new());
        };
        let rest = self.partial.split_off(last_newline + 1);
        let complete = std::mem::replace(&mut self.partial, rest);

        Ok(complete
            .split(|&b| b == b'\n')
            .filter(|line| !line.is_empty())
            .map(|line| {
                let line = line.strip_suffix(b"\r").unwrap_or(line);
                String::from_utf8_lossy(line).into_owned()
            })
            .collect())
    }

    fn restart(&mut self) {
        self.pos = 0;
        self.partial.clear();
    }
}

/// Polling interval: fast while the game writes, slower after a quiet spell.
pub fn poll_interval(idle: Duration) -> Duration {
    if idle < Duration::from_secs(10) {
        Duration::from_millis(50)
    } else {
        Duration::from_millis(250)
    }
}

/// Only the most recent [`spawn`] keeps running. Earlier threads see a newer
/// generation and stop.
#[derive(Default, Clone)]
pub struct TailControl {
    generation: Arc<AtomicU64>,
}

impl TailControl {
    /// Stops the running tail. The app replaces tails but never stops one.
    #[cfg(test)]
    pub fn stop(&self) {
        self.generation.fetch_add(1, Ordering::SeqCst);
    }
}

/// Runs `tail` on a background thread and calls `on_line` for every new
/// line, until a later `spawn` or [`TailControl::stop`]. `on_error` gets
/// read errors; the tail keeps trying after one.
pub fn spawn(
    control: &TailControl,
    mut tail: LogTail,
    mut on_line: impl FnMut(&str) + Send + 'static,
    mut on_error: impl FnMut(&io::Error) + Send + 'static,
) {
    let generation = control.generation.fetch_add(1, Ordering::SeqCst) + 1;
    let current = control.generation.clone();

    thread::spawn(move || {
        let mut last_activity = Instant::now();
        let mut failing = false;
        while current.load(Ordering::SeqCst) == generation {
            match tail.poll() {
                Ok(lines) => {
                    failing = false;
                    if !lines.is_empty() {
                        last_activity = Instant::now();
                    }
                    for line in &lines {
                        on_line(line);
                    }
                }
                Err(e) => {
                    if !failing {
                        on_error(&e);
                    }
                    failing = true;
                }
            }
            thread::sleep(poll_interval(last_activity.elapsed()));
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    struct TempLog {
        dir: PathBuf,
        path: PathBuf,
    }

    impl TempLog {
        fn new(name: &str, initial: &str) -> Self {
            let dir =
                std::env::temp_dir().join(format!("waystone-tail-{name}-{}", std::process::id()));
            fs::create_dir_all(&dir).unwrap();
            let path = dir.join("Client.txt");
            fs::write(&path, initial).unwrap();
            Self { dir, path }
        }

        fn append(&self, text: &str) {
            let mut f = fs::OpenOptions::new()
                .append(true)
                .open(&self.path)
                .unwrap();
            f.write_all(text.as_bytes()).unwrap();
        }
    }

    impl Drop for TempLog {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.dir);
        }
    }

    #[test]
    fn starts_at_end_and_reads_appended_lines() {
        let log = TempLog::new("append", "old line\n");
        let mut tail = LogTail::open_at_end(&log.path).unwrap();
        assert!(tail.poll().unwrap().is_empty());

        log.append("one\ntwo\n");
        assert_eq!(tail.poll().unwrap(), ["one", "two"]);
        assert!(tail.poll().unwrap().is_empty());
    }

    #[test]
    fn holds_a_partial_line_until_it_ends() {
        let log = TempLog::new("partial", "");
        let mut tail = LogTail::open_at_end(&log.path).unwrap();

        log.append("Generating level 1 ar");
        assert!(tail.poll().unwrap().is_empty());
        log.append("ea \"G1_1\"\r\nnext");
        assert_eq!(tail.poll().unwrap(), ["Generating level 1 area \"G1_1\""]);
        log.append("\n");
        assert_eq!(tail.poll().unwrap(), ["next"]);
    }

    #[test]
    fn rereads_from_start_after_truncation() {
        let log = TempLog::new("truncate", "a long line that will go away\n");
        let mut tail = LogTail::open_at_end(&log.path).unwrap();

        fs::write(&log.path, "fresh\n").unwrap();
        assert_eq!(tail.poll().unwrap(), ["fresh"]);
    }

    #[cfg(unix)]
    #[test]
    fn follows_a_replaced_file() {
        let log = TempLog::new("rotate", "before\n");
        let mut tail = LogTail::open_at_end(&log.path).unwrap();

        let rotated = log.dir.join("Client.old.txt");
        fs::rename(&log.path, &rotated).unwrap();
        fs::write(&log.path, "after rotation, longer than before\n").unwrap();
        assert_eq!(tail.poll().unwrap(), ["after rotation, longer than before"]);
    }

    #[test]
    fn survives_delete_and_recreate() {
        let log = TempLog::new("delete", "before\n");
        let mut tail = LogTail::open_at_end(&log.path).unwrap();

        fs::remove_file(&log.path).unwrap();
        assert!(tail.poll().unwrap().is_empty());

        fs::write(&log.path, "back\n").unwrap();
        assert_eq!(tail.poll().unwrap(), ["back"]);
    }

    #[test]
    fn invalid_utf8_does_not_stop_the_tail() {
        let log = TempLog::new("utf8", "");
        let mut tail = LogTail::open_at_end(&log.path).unwrap();

        let mut f = fs::OpenOptions::new().append(true).open(&log.path).unwrap();
        f.write_all(b"bad \xff byte\nok\n").unwrap();
        assert_eq!(tail.poll().unwrap(), ["bad \u{fffd} byte", "ok"]);
    }

    #[test]
    fn interval_backs_off_when_idle() {
        assert_eq!(
            poll_interval(Duration::from_secs(1)),
            Duration::from_millis(50)
        );
        assert_eq!(
            poll_interval(Duration::from_secs(30)),
            Duration::from_millis(250)
        );
    }

    #[test]
    fn a_new_spawn_stops_the_previous_one() {
        use std::sync::mpsc;

        let log = TempLog::new("spawn", "");
        let control = TailControl::default();
        let (tx, rx) = mpsc::channel::<(u8, String)>();

        let tx1 = tx.clone();
        spawn(
            &control,
            LogTail::open_at_end(&log.path).unwrap(),
            move |l| tx1.send((1, l.to_string())).unwrap(),
            |_| {},
        );
        let tx2 = tx.clone();
        spawn(
            &control,
            LogTail::open_at_end(&log.path).unwrap(),
            move |l| tx2.send((2, l.to_string())).unwrap(),
            |_| {},
        );
        thread::sleep(Duration::from_millis(150));

        log.append("line\n");
        let got = rx.recv_timeout(Duration::from_secs(2)).unwrap();
        assert_eq!(got, (2, "line".to_string()));
        assert!(rx.recv_timeout(Duration::from_millis(300)).is_err());

        control.stop();
    }
}
