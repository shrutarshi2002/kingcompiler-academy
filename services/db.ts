
import { 
  collection, 
  getDocs, 
  setDoc, 
  doc, 
  deleteDoc, 
  query, 
  where, 
  updateDoc,
  Timestamp,
  orderBy,
  limit
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';
import { db } from './firebase';
import { Student, ClassSchedule, ClassSession, AttendanceRecord, GroupBatch } from '../types';
import { addDays, format, addWeeks, isAfter, isBefore } from 'date-fns';

const COLLECTIONS = {
  STUDENTS: 'students',
  GROUPS: 'groups',
  SCHEDULES: 'classSchedules',
  SESSIONS: 'classSessions',
  ATTENDANCE: 'attendance'
};

// Firestore does not accept 'undefined'. This helper converts undefined to null or removes them.
const sanitize = (data: any) => {
  const clean = { ...data };
  Object.keys(clean).forEach(key => {
    if (clean[key] === undefined) {
      clean[key] = null;
    }
  });
  return clean;
};

export const dbService = {
  // --- STUDENTS ---
  getStudents: async (): Promise<Student[]> => {
    const q = query(collection(db, COLLECTIONS.STUDENTS));
    const snapshot = await getDocs(q);
    const students = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));
    return students.sort((a, b) => a.fullName.localeCompare(b.fullName));
  },
  
  saveStudent: async (student: Student) => {
    const studentRef = doc(db, COLLECTIONS.STUDENTS, student.id);
    await setDoc(studentRef, sanitize(student), { merge: true });
  },

  deleteStudent: async (id: string) => {
    await deleteDoc(doc(db, COLLECTIONS.STUDENTS, id));
  },

  // --- GROUPS ---
  getGroups: async (): Promise<GroupBatch[]> => {
    const q = query(collection(db, COLLECTIONS.GROUPS));
    const snapshot = await getDocs(q);
    const groups = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as GroupBatch));
    return groups.sort((a, b) => a.name.localeCompare(b.name));
  },

  saveGroup: async (group: GroupBatch) => {
    const groupRef = doc(db, COLLECTIONS.GROUPS, group.id);
    await setDoc(groupRef, sanitize(group), { merge: true });
  },

  deleteGroup: async (id: string) => {
    await deleteDoc(doc(db, COLLECTIONS.GROUPS, id));
  },

  // --- SCHEDULES ---
  getSchedules: async (studentId?: string, groupId?: string): Promise<ClassSchedule[]> => {
    const coll = collection(db, COLLECTIONS.SCHEDULES);
    let q = query(coll);
    if (studentId) q = query(coll, where('studentId', '==', studentId));
    if (groupId) q = query(coll, where('groupId', '==', groupId));
    
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ClassSchedule));
  },

  saveSchedule: async (schedule: ClassSchedule) => {
    const scheduleRef = doc(db, COLLECTIONS.SCHEDULES, schedule.id);
    await setDoc(scheduleRef, sanitize(schedule), { merge: true });
    await dbService.generateSessionsForSchedule(schedule);
  },

  deleteSchedule: async (id: string) => {
    await deleteDoc(doc(db, COLLECTIONS.SCHEDULES, id));
  },

  // --- SESSIONS ---
  getSessions: async (): Promise<ClassSession[]> => {
    const q = query(collection(db, COLLECTIONS.SESSIONS));
    const snapshot = await getDocs(q);
    const sessions = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ClassSession));
    return sessions.sort((a, b) => a.start.localeCompare(b.start));
  },

  updateSession: async (updatedSession: ClassSession) => {
    const sessionRef = doc(db, COLLECTIONS.SESSIONS, updatedSession.id);
    await updateDoc(sessionRef, sanitize(updatedSession));
  },

  // --- ATTENDANCE ---
  getAttendance: async (studentId?: string): Promise<AttendanceRecord[]> => {
    const coll = collection(db, COLLECTIONS.ATTENDANCE);
    let records: AttendanceRecord[] = [];
    
    if (studentId) {
      const q = query(coll, where('studentId', '==', studentId));
      const snapshot = await getDocs(q);
      records = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AttendanceRecord));
    } else {
      const q = query(coll, limit(100));
      const snapshot = await getDocs(q);
      records = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AttendanceRecord));
    }
    
    return records.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  },

  saveAttendance: async (record: AttendanceRecord) => {
    const attendanceRef = doc(db, COLLECTIONS.ATTENDANCE, record.id);
    await setDoc(attendanceRef, sanitize(record));
  },

  // --- AUTOMATION ENGINE ---
  syncAllSessions: async () => {
    const schedules = await dbService.getSchedules();
    const activeSchedules = schedules.filter(s => s.active);
    for (const schedule of activeSchedules) {
      await dbService.generateSessionsForSchedule(schedule);
    }
  },

  generateSessionsForSchedule: async (schedule: ClassSchedule) => {
    if (!schedule.active) return;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const projectionLimit = addWeeks(today, 3);
    const scheduleStartDate = new Date(schedule.startDate + 'T00:00:00');
    
    let current = isAfter(scheduleStartDate, today) ? scheduleStartDate : today;

    while (isBefore(current, projectionLimit)) {
      const day = current.getDay();
      if (schedule.days.includes(day)) {
        const dateStr = format(current, 'yyyy-MM-dd');
        const start = `${dateStr}T${schedule.startTime}:00`;
        const end = `${dateStr}T${schedule.endTime}:00`;
        
        // Use a deterministic ID based on schedule and time to prevent duplicates
        const deterministicId = `sess_${schedule.id}_${start.replace(/[:.-]/g, '')}`;
        
        // Using setDoc with merge: true ensures we update existing sessions
        // and only set properties if they don't already have complex data (like custom topics)
        await setDoc(doc(db, COLLECTIONS.SESSIONS, deterministicId), sanitize({
          id: deterministicId,
          studentId: schedule.studentId || null,
          studentName: schedule.studentName || null,
          groupId: schedule.groupId || null,
          groupName: schedule.groupName || null,
          scheduleId: schedule.id,
          start,
          end,
          status: 'upcoming',
          topic: 'Scheduled Session'
        }), { merge: true });
      }
      current = addDays(current, 1);
    }
  }
};
