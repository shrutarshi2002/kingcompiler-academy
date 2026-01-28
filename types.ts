
export type BillingType = 'monthly' | 'per_class';
export type FeeStatus = 'paid' | 'due' | 'blocked';
export type SessionStatus = 'upcoming' | 'completed' | 'cancelled';

export interface Student {
  id: string;
  fullName: string;
  age: number;
  course: string;
  level: string;
  joiningDate: string;
  billing: {
    type: BillingType;
    feeAmount: number;
    totalClassesAllowed: number;
    classesAttended: number;
    feeStatus: FeeStatus;
  };
  currentTopicIndex: number;
  assignedTopics: string[];
}

export interface GroupBatch {
  id: string;
  name: string;
  course: string;
  level: string;
  studentIds: string[];
  active: boolean;
}

export interface ClassSchedule {
  id: string;
  studentId?: string; // For individual
  studentName?: string; // For individual
  groupId?: string; // For group batch
  groupName?: string; // For group batch
  days: number[]; // 0-6 (Sun-Sat)
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  startDate: string;
  active: boolean;
}

export interface ClassSession {
  id: string;
  studentId?: string;
  studentName?: string;
  groupId?: string;
  groupName?: string;
  scheduleId: string;
  start: string; // ISO string
  end: string; // ISO string
  status: SessionStatus;
  topic?: string;
}

export interface AttendanceRecord {
  id: string;
  sessionId: string;
  studentId: string;
  date: string;
  present: boolean;
  topicCompleted: string;
}

export interface LevelTopic {
  level: string;
  topics: string[];
}
