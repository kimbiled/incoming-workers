import dayjs, { Dayjs } from 'dayjs';

const OPERATIONAL_DAY_START_HOUR = Number(
  process.env.NEXT_PUBLIC_OPERATIONAL_DAY_START_HOUR ?? 5,
);

export function getOperationalDay(now: Dayjs = dayjs()) {
  return now.subtract(OPERATIONAL_DAY_START_HOUR, 'hour');
}
