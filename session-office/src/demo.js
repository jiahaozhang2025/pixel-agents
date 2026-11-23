// The demo: session-office on an office of example sessions (demo-office.js), kept apart from a real one (its files
// in runtime-demo/, its window on port 4311 and its office on 3101 unless told otherwise). Each start begins afresh.
//
//   node src/demo.js [--gui-port 4311] [--office-port 3101] [--no-window]      (npm run demo)
process.env.SESSION_OFFICE_DEMO = '1';
const { writeDemo, startDemo } = await import('./demo-office.js');
writeDemo();
for (const [flag, port] of [['--gui-port', '4311'], ['--office-port', '3101']]) {
  if (!process.argv.includes(flag)) process.argv.push(flag, port);
}
await import('./main.js');
startDemo();
