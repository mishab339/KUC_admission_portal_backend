export interface JwtPayload {
    sub:string;
    applicationNumber?:string
    email:string;
    role:string;
    // type:string;
    iat?:number;
    exp?:number
}

export interface RefreshJwtPayload {
    sub:string
}