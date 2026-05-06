import { from } from "rxjs";

export interface MailOptions{
    to:string | string[],
    subject:string,
    template?:string,
    context?:Record<string,any>,
    html?:string,
    text?:string,
    attachments?:Array<{
        filename:string,
        path?:string,
        content?:string,
        contentType?:string
    }>,
    cc?:string|string[],
    bcc?:string|string[],
    replyTo?:string

}