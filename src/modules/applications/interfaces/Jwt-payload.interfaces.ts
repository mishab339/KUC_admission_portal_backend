export interface JwtPayload {
  sub:               string;   // applicant UUID
  applicationNumber: string;
  role:              'applicant';
  type:              'access' | 'refresh';
}
 