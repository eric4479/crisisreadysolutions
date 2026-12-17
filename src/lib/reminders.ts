import {today} from './plans';

// Treat card expirations as calendar dates, never as instants in the viewer's zone.
export function reminderDate(expiry:string){
  const day = new Date(expiry);
  day.setUTCDate(day.getUTCDate()-30);
  const early=day.toISOString().slice(0,10);
  return early < today() ? today() : early;
}
export function calendar(id:string,due:string,course:string){
  const stamp = new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Crisis Ready Solutions//Renewal//EN',
    'BEGIN:VEVENT',`UID:${id}@crisisreadysolutions.com`,`DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${due.replaceAll('-','')}`,`SUMMARY:Plan renewal - HSI ${course}`,
    'TRANSP:TRANSPARENT','BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0S',
    'DESCRIPTION:Check your card and plan a renewal class','END:VALARM',
    'END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
