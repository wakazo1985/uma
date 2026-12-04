// JST schedule handling, independent of any data provider.
export function raceInstant(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))
    throw new RangeError("Invalid schedule format");
  const value = Date.parse(date+"T"+time+":00+09:00");
  if (!Number.isFinite(value) || new Date(value+9*3600000).toISOString().slice(0,16)!==date+"T"+time)
    throw new RangeError("Invalid JST date");
  return value;
}
export function finalDeadline(date,time) {return raceInstant(date,time)-30*60000;}
export function scheduleState({date,time,confirmed=false},now=Date.now()) {
  const start=raceInstant(date,time), deadline=start-30*60000;
  if (!Number.isFinite(now)) throw new RangeError("Invalid current instant");
  if (now>=start) return "started_or_finished";
  if (!confirmed) return now>=deadline?"unconfirmed_deadline_passed":"provisional";
  return now>=deadline?"deadline_reached":"confirmed";
}
export function weekWindow(now=Date.now(), offset=0) {
  if (!Number.isFinite(now)||!Number.isInteger(offset)) throw new RangeError("Invalid week");
  const d=new Date(now+9*3600000);
  d.setUTCHours(0,0,0,0);
  d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7)+offset*7);
  const start=d.toISOString().slice(0,10);
  d.setUTCDate(d.getUTCDate()+6);
  return {start,end:d.toISOString().slice(0,10)};
}
