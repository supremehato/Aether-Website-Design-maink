// DISABLED: With the new per-booking pause logic, compensation is no longer needed.
//
// OLD logic: Pause froze timers; this job added 5 min to Luarmor keys every 5 min during pause.
// NEW logic: On pause we expire keys immediately and store remaining_seconds per booking.
//            On unpause we restore each key to expire (remaining_seconds) from now.
//
// The compensation job would conflict with the new logic (keys are intentionally expired
// during pause). Keep this as a no-op so the scheduler doesn't need to be changed.
export async function compensatePausedTime() {
  return;
}
