# Zabanyar

A lightweight Persian RTL study planner. Schedule daily language practice, check off tasks, track consecutive study days and run a Pomodoro timer. No dependencies, build step or backend.

## Run

1. From this folder, run `python3 -m http.server 8000 --bind 127.0.0.1`.
2. Open http://localhost:8000/ and let the first load finish. Reload once to check offline access.
3. Use your browser's Install option. For phones, publish the folder on HTTPS and open that URL. In iOS Safari, use Share → Add to Home Screen.

Use localhost or HTTPS for the service worker. Increment the cache version in sw.js when changing assets and close old tabs to activate the update.

## MVP limits

- Data stays in localStorage for one browser and origin. Clearing site data removes it. Use one tab at a time.
- Only today's plan is visible. A local day counts if it retains a completed task. Yesterday's streak remains visible until today's first completion or the next midnight.
- Time ranges must end on the same day. Changing the timer preset resets the session. The timer uses the device clock and has no background alarm.

## Next steps

Add recurring tasks, weekly history, custom focus lengths and JSON export/import.
