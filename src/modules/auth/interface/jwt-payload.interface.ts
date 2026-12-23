// export interface JwtPayload {
//   sub: string;
//   kind?: string;
//   sid?: string;
//   applicationNumber?: string;
//   email: string;
//   role: string;
// //   collegeId?: string;
// //   staffId?: string;
//   // type:string;
//   iat?: number;
//   exp?: number;
// }

// export interface RefreshJwtPayload {
//   kind?: string;
//   sub: string;
// }

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  kind: 'access';
  sid: string;
  applicationNumber?: string;
  iat?: number;
  exp?: number;
}

export interface RefreshJwtPayload {
  sub: string;
  kind: 'refresh';
  jti: string;
  iat?: number;
  exp?: number;
}
