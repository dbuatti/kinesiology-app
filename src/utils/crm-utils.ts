import { differenceInYears, format, intervalToDuration } from "date-fns";
import { Appointment } from "@/types/crm";

export const calculateAge = (date: Date): number => {
  return differenceInYears(new Date(), date);
};

export const getStarSign = (date: Date): string => {
  const month = date.getMonth() + 1;
  const day = date.getDate();

  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return "Aries";
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return "Taurus";
  if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) return "Gemini";
  if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) return "Cancer";
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return "Leo";
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return "Virgo";
  if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) return "Libra";
  if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) return "Scorpio";
  if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) return "Sagittarius";
  if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return "Capricorn";
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return "Aquarius";
  return "Pisces";
};

export const formatDuration = (seconds: number): string => {
  const duration = intervalToDuration({ start: 0, end: seconds * 1000 });
  const parts = [];
  if (duration.hours) parts.push(`${duration.hours}h`);
  if (duration.minutes) parts.push(`${duration.minutes}m`);
  if (duration.seconds || parts.length === 0) parts.push(`${duration.seconds}s`);
  return parts.join(" ");
};

export const getClientRollups = (appointments: Appointment[]) => {
  const active = appointments.filter(a => a.status !== 'Cancelled');
  // Upcoming bookings aren't sessions yet: count and date only what has started.
  const now = Date.now();
  const past = active.filter(a => a.date.getTime() <= now);
  const sorted = [...past].sort((a, b) => b.date.getTime() - a.date.getTime());
  
  return {
    allAppointmentDates: active.map(a => format(a.date, "MMM d, yyyy")),
    lastAppointment: sorted[0]?.date ? format(sorted[0].date, "MMM d, yyyy") : "No sessions yet",
    totalSessions: past.length,
    upcomingSessions: active.length - past.length
  };
};

export const groupAppointmentsByMonth = <T extends Appointment>(appointments: T[], order: 'asc' | 'desc' = 'desc') => {
  const groups: Record<string, T[]> = {};
  
  appointments.forEach(app => {
    const key = format(app.date, "MMMM yyyy");
    if (!groups[key]) groups[key] = [];
    groups[key].push(app);
  });
  
  return Object.entries(groups)
    .sort((a, b) => {
      const timeA = new Date(a[1][0].date).getTime();
      const timeB = new Date(b[1][0].date).getTime();
      return order === 'desc' ? timeB - timeA : timeA - timeB;
    })
    .map(([month, apps]) => {
      // Sort appointments WITHIN the month
      const sortedApps = [...apps].sort((a, b) => {
        const timeA = a.date.getTime();
        const timeB = b.date.getTime();
        return order === 'desc' ? timeB - timeA : timeA - timeB;
      });
      return [month, sortedApps];
    }) as [string, T[]][];
};

export const isMeridianPeakNow = (peakTimeStr: string, currentHour: number): boolean => {
  if (!peakTimeStr || peakTimeStr === 'None') return false;
  
  const parts = peakTimeStr.toLowerCase().split('-').map(p => p.trim());
  
  const parseHour = (s: string) => {
    const hour = parseInt(s);
    if (s.includes('pm') && hour !== 12) return hour + 12;
    if (s.includes('am') && hour === 12) return 0;
    return hour;
  };

  try {
    const start = parseHour(parts[0]);
    const end = parseHour(parts[1]);

    if (start > end) {
      return currentHour >= start || currentHour < end;
    }
    return currentHour >= start && currentHour < end;
  } catch {
    return false;
  }
};

export const isDemoSession = (clientId: string | null | undefined, appointmentId: string | null | undefined): boolean => {
  const cId = clientId || '';
  const aId = appointmentId || '';
  return cId.includes('demo') || aId.includes('demo') || aId.includes('00000000');
};