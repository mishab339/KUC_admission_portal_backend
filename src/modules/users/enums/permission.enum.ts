export enum Permission {
  // College Management
  CREATE_COLLEGE = 'create_college',
  UPDATE_COLLEGE = 'update_college',
  DELETE_COLLEGE = 'delete_college',
  VIEW_COLLEGE = 'view_college',

  // Application Management
  CREATE_APPLICATION = 'create_application',
  UPDATE_APPLICATION = 'update_application',
  DELETE_APPLICATION = 'delete_application',
  VIEW_APPLICATION = 'view_application',
  APPROVE_APPLICATION = 'approve_application',
  REJECT_APPLICATION = 'reject_application',

  // User Management
  CREATE_USER = 'create_user',
  UPDATE_USER = 'update_user',
  DELETE_USER = 'delete_user',
  VIEW_USER = 'view_user',

  // Department Management
  CREATE_DEPARTMENT = 'create_department',
  UPDATE_DEPARTMENT = 'update_department',
  DELETE_DEPARTMENT = 'delete_department',
  VIEW_DEPARTMENT = 'view_department',

  // Course Management
  CREATE_COURSE = 'create_course',
  UPDATE_COURSE = 'update_course',
  DELETE_COURSE = 'delete_course',
  VIEW_COURSE = 'view_course',

  // Reports & Analytics
  VIEW_REPORTS = 'view_reports',
  EXPORT_DATA = 'export_data',

  // System Settings
  MANAGE_SETTINGS = 'manage_settings',
  VIEW_AUDIT_LOGS = 'view_audit_logs',
}