/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'admin' | 'secretary' | 'teacher';

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  teacherId?: string;
}

export type TeacherStatus = 'permanent' | 'vacataire';
export type TeacherGrade = 'assistant' | 'maitre_assistant' | 'professeur';

export interface Department {
  id: string;
  name: string;
  created_at?: string;
  updated_at?: string;
}

export interface Teacher {
  id: string;
  firstName: string;
  lastName: string;
  grade: TeacherGrade;
  department: string;
  status: TeacherStatus;
  hourlyRate: number;
  email: string;
  phone: string;
}

export type Level = 'L1' | 'L2' | 'L3' | 'M1' | 'M2';

export interface Course {
  id: string;
  title: string;
  department: string;
  level: Level;
  semester: number;
  plannedHours: number;
  credits: number;
}

export interface Sequence {
  id: string;
  courseId: string;
  title: string;
  description?: string | null;
  orderIndex: number;
  courseTitle?: string;
  resourcesCount?: number;
}

export type ResourceType = 'text' | 'video' | 'doc' | 'quiz' | 'interactive' | 'exam';
export type Complexity = 'low' | 'medium' | 'high';

export interface Resource {
  id: string;
  sequenceId?: string | null;
  courseId: string;
  title: string;
  type: ResourceType;
  complexity: Complexity;
  sequenceTitle?: string;
}

export type ActivityType = 'creation' | 'update';
export type ActivityStatus = 'pending' | 'validated' | 'rejected';

export interface ActivityValidationEntry {
  id: string;
  activityId: string;
  previousStatus: ActivityStatus | null;
  newStatus: ActivityStatus;
  reason?: string | null;
  changedBy?: string | null;
  changedByName?: string | null;
  changedAt: string;
}

export type NotificationType = 'activity_created' | 'activity_validated' | 'activity_rejected' | 'system';

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedActivityId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface Activity {
  id: string;
  teacherId: string;
  resourceId: string;
  courseId: string;
  type: ActivityType;
  complexity: Complexity;
  hours: number;
  date: string;
  status: ActivityStatus;
  createdAt?: string;
  validatedAt?: string | null;
  rejectedReason?: string | null;
  validatorId?: string;
  history?: ActivityValidationEntry[];
}

export const COMPLEXITY_WEIGHTS = {
  creation: {
    low: 1,
    medium: 2,
    high: 4
  },
  update: {
    low: 0.5,
    medium: 1,
    high: 2
  }
};

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  text: 'Contenu Textuel',
  video: 'Vidéo',
  doc: 'Document',
  quiz: 'Quiz',
  interactive: 'Activité Interactive',
  exam: 'Évaluation'
};
