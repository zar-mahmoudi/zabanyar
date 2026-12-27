# Zabanyar

An offline Persian RTL language planner built with plain HTML, CSS and JavaScript. No build tools or backend.

## Run

Run `python3 -m http.server 8000 --bind 127.0.0.1` here and open http://localhost:8000/. For phones, publish the folder over HTTPS, load it online and install from the browser menu. To update, open online, close all app windows and reopen. Bump the cache version in sw.js when changing assets.

## Data and backups

Use the same installed app, browser profile and origin. The first launch copies legacy study.days and study.timer into study.v2 without changing the originals. Never clear site data to update. Storage is local and can be evicted. Download JSON backups regularly and keep them private. Restore replaces current records after validation and confirmation, keeps one rollback snapshot and pauses the imported timer.

## Limits

- Use one window at a time. No account sync or background alarms.
- Recurrence creates individual tasks for 1–52 weeks starting on the selected date. Edit one occurrence or include later incomplete ones.
- Select a task from today's plan before focusing. Pausing, resetting and finishing record elapsed time. The weekly report includes active time as of opening it. Checking a task is separate from tracking time. Only completed tasks count for streaks. Legacy tasks have no inferred focus time.

## Next steps

Custom durations, monthly reports and optional reminders.
