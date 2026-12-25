// Wall clock to instant, as data. The skipped and repeated times of five zones.
// zones.js runs them against the library and cli/conformance has them for every implementation.

// [zone, year, month, day, hour, minute, expected instant, what]
const instants = [
  ["America/New_York", 2023, 3, 12, 1, 59, "2023-03-12T06:59:00Z", "just before the skip"],
  ["America/New_York", 2023, 3, 12, 2, 30, "2023-03-12T07:30:00Z", "skipped time moves forward 1 hour"],
  ["America/New_York", 2023, 3, 12, 3, 0, "2023-03-12T07:00:00Z", "just after the skip"],
  ["America/New_York", 2023, 11, 5, 1, 30, "2023-11-05T05:30:00Z", "repeated time takes the earlier"],
  ["America/New_York", 2023, 11, 5, 2, 0, "2023-11-05T07:00:00Z", "after the repeat"],
  ["Australia/Sydney", 2023, 10, 1, 2, 30, "2023-09-30T16:30:00Z", "Sydney skip"],
  ["Australia/Sydney", 2023, 4, 2, 2, 30, "2023-04-01T15:30:00Z", "Sydney repeat"],
  ["Australia/Lord_Howe", 2023, 10, 1, 2, 15, "2023-09-30T15:45:00Z", "skip of 30 minutes"],
  ["Australia/Lord_Howe", 2023, 4, 2, 1, 45, "2023-04-01T14:45:00Z", "repeat of 30 minutes"],
  ["Asia/Tokyo", 2023, 1, 1, 9, 0, "2023-01-01T00:00:00Z", "Tokyo"],
  ["UTC", 2023, 1, 1, 9, 0, "2023-01-01T09:00:00Z", "UTC"],
];

module.exports = { instants };
