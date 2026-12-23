import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Transporter } from 'nodemailer';
import * as nodemailer from 'nodemailer';
import * as fs from 'fs';
import path from 'path';
import { MailOptions } from '@/modules/mail/interfaces/mail-options.interface';
import * as Handlebars from 'handlebars';

@Injectable()
export class MailServices {
  private readonly logger = new Logger(MailServices.name);
  private transporter!: Transporter;
  private templateCache: Map<string, HandlebarsTemplateDelegate> = new Map();

  constructor(private configService: ConfigService) {
    this.initializeTransport();
    this.registerHelpers();
  }

  private initializeTransport() {
    const config = {
      host: this.configService.get<string>('MAIL_HOST'),
      port: this.configService.get<number>('MAIL_PORT'),
      secure: this.configService.get<number>('MAIL_PORT') === 465,
      auth: {
        user: this.configService.get<string>('MAIL_USER'),
        pass: this.configService.get<string>('MAIL_PASSWORD'),
      },
      tls: {
        rejectUnauthorized: true,
      },
    };

    this.transporter = nodemailer.createTransport(config);
    this.transporter.verify((error, success) => {
      if (error) {
        this.logger.error(`Mail server connection failed: ${error.message}`);
      } else {
        this.logger.log('Mail server is ready to send emails');
      }
    });
  }

  /**
   * Register Handlebars helpers
   */
  private registerHelpers() {
    Handlebars.registerHelper('formatData', (date: Date) => {
      if (!date) return '';
      return new Date(date).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    });

    Handlebars.registerHelper('formateDateTime', (date: Date) => {
      if (!date) return '';
      return new Date(date).toLocaleString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    });

    Handlebars.registerHelper('uppercase', (str: string) => {
      return str ? str.toUpperCase() : '';
    });

    Handlebars.registerHelper('lowercase', (str: string) => {
      return str ? str.toLowerCase() : '';
    });

    Handlebars.registerHelper('eq', (a: any, b: any) => {
      return a === b;
    });
  }

  /**
   * Load and compile template
   */
  private async loadTemplate(
    templateName: string,
  ): Promise<HandlebarsTemplateDelegate> {
    // if (this.templateCache.has(templateName)) {
    //   return this.templateCache.get(templateName);
    // }
    const cached = this.templateCache.get(templateName);
    if (cached) {
      return cached;
    }
    try {
      const templatePath = path.join(
        process.cwd(),
        'src/modules/mail/templates',
        `${templateName}.hbs`,
      );
      const templateContent = fs.readFileSync(templatePath, 'utf-8');
      const compiled = Handlebars.compile(templateContent);

      this.templateCache.set(templateName, compiled);
      return compiled;
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(
          `Failed to load template ${templateName}: ${error.message}`,
        );
      }
      throw new Error(`Template ${templateName} not found`);
    }
  }
  sendVerificationCode(email: string, token: string) {
    return this.sendMail({
      to: email,
      subject: 'Verify your admission portal account',
      text:
        'Enter this verification code in the admission portal within 24 hours: ' +
        token,
    });
  }

  async sendMail(options: MailOptions): Promise<boolean> {
    try {
      let html = options.html;
      if (options.template) {
        const template = await this.loadTemplate(options.template);
        html = template(options.context || {});
      }

      const mailOptions = {
        from: `"${this.configService.get<string>('MAIL_FROM_NAME')}"<${this.configService.get<string>('MAIL_FROM')}>`,
        to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
        subject: options.subject,
        html,
        text: options.text,
        attachments: options.attachments,
        cc: options.cc,
        bcc: options.bcc,
        replyTo: options.replyTo,
      };

      const info = await this.transporter.sendMail(mailOptions);

      this.logger.log(
        `Email sent successfully to ${options.to}: ${info.messageId}`,
      );
      return true;
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Failed to send email: ${error.message}`);
      }
      return false;
    }
  }

  /**
   * Send bulk emails
   */

  async sendBulkMail(
    recipients: string[],
    options: Omit<MailOptions, 'to'>,
  ): Promise<{ success: string[]; failed: string[] }> {
    const result: { success: string[]; failed: string[] } = {
      success: [],
      failed: [],
    };

    for (const recipient of recipients) {
      const sent = await this.sendMail({ ...options, to: recipient });
      if (sent) {
        result.success.push(recipient);
      } else {
        result.failed.push(recipient);
      }
    }
    this.logger.log(
      `Bulk email sent: ${result.success.length} succeeded, ${result.failed.length} failed`,
    );
    return result;
  }

  // ============================================
  // SECTION STAFF EMAIL METHODS
  // ============================================
  /**
   * Send activation email to new section staff
   */
  async sendActivationEmail(
    email: string,
    name: string,
    temporaryPassword: string,
    activationToken?: string,
    sectionName?: string,
  ): Promise<boolean> {
    const activationLink = `${this.configService.get<string>('FRONTEND_URL')}/activate/${activationToken}`;
    return await this.sendMail({
      to: email,
      subject: 'Welcome to Admission Portal - Activate Your Account',
      template: 'staff-activation',
      context: {
        name,
        email,
        temporaryPassword,
        activationLink,
        sectionName,
        supportEmail: this.configService.get<string>('SUPPORT_EMAIL'),
        currentYear: new Date().getFullYear(),
      },
    });
  }
  /**
   * Send password reset email to section staff
   */
  async sendStaffPasswordResetEmail(
    email: string,
    staffName: string,
    temporaryPassword: string,
  ): Promise<boolean> {
    return await this.sendMail({
      to: email,
      subject: 'Password Reset - Admission Portal',
      template: 'staff-password-reset',
      context: {
        staffName,
        temporaryPassword,
        loginUrl: `${this.configService.get<string>('FRONTEND_URL')}/login`,
        supportEmail: this.configService.get<string>('SUPPORT_EMAIL'),
        currentYear: new Date().getFullYear(),
      },
    });
  }

  /**
   * Send suspicious login alert
   */
  async sendSuspiciousLoginAlert(
    email: string,
    staffName: string,
    loginDetails: {
      ipAddress: string;
      location: string;
      device: string;
      timestamp: Date;
    },
  ): Promise<boolean> {
    return await this.sendMail({
      to: email,
      subject: '⚠️ Suspicious Login Detected - Admission Portal',
      template: 'suspicious-login-alert',
      context: {
        staffName,
        ...loginDetails,
        securityUrl: `${this.configService.get<string>('FRONTEND_URL')}/security`,
        supportEmail: this.configService.get<string>('SUPPORT_EMAIL'),
        currentYear: new Date().getFullYear(),
      },
    });
  }
  /**
   * Send new device login notification
   */
  async sendNewDeviceLoginNotification(
    email: string,
    staffName: string,
    deviceInfo: {
      device: string;
      browser: string;
      os: string;
      location: string;
      timestamp: string;
    },
  ): Promise<boolean> {
    return await this.sendMail({
      to: email,
      subject: 'New Device Login - Admission Portal',
      template: 'new-device-login',
      context: {
        staffName,
        ...deviceInfo,
        currentYear: new Date().getFullYear(),
      },
    });
  }
  // ============================================
  // STUDENT/APPLICANT EMAIL METHODS
  // ============================================

  /**
   * Send registration confirmation to student
   */
  async sendStudentRegistrationEmail(
    email: string,
    studentName: string,
    registrationNumber: string,
    verificationLink: string,
  ): Promise<boolean> {
    return await this.sendMail({
      to: email,
      subject: 'Registration Successful - Admission Portal',
      template: 'student-registration',
      context: {
        studentName,
        registrationNumber,
        verificationLink,
        loginUrl: `${this.configService.get<string>('FRONTEND_URL')}/login`,
        currentYear: new Date().getFullYear(),
      },
    });
  }

  /**
   * Send application submitted confirmation
   */
  async sendApplicationSubmittedEmail(
    email: string,
    applicantName: string,
    applicationNumber: string,
    courseName: string,
  ): Promise<boolean> {
    return await this.sendMail({
      to: email,
      subject: `Application Submitted Successfully - ${applicationNumber}`,
      template: 'application-submitted',
      context: {
        applicantName,
        applicationNumber,
        courseName,
        trackUrl: `${this.configService.get<string>('FRONTEND_URL')}/track/${applicationNumber}`,
        currentYear: new Date().getFullYear(),
      },
    });
  }

  /**
   * Send application status update
   */
  async sendApplicationStatusUpdateEmail(
    email: string,
    applicantName: string,
    applicationNumber: string,
    status: string,
    remarks?: string,
  ): Promise<boolean> {
    return await this.sendMail({
      to: email,
      subject: `Application Status Update - ${applicationNumber}`,
      template: 'application-status-update',
      context: {
        applicantName,
        applicationNumber,
        status,
        remarks,
        dashboardUrl: `${this.configService.get<string>('FRONTEND_URL')}/dashboard`,
        currentYear: new Date().getFullYear(),
      },
    });
  }
  /**
   * Send admission offer letter
   */
  async sendAdmissionOfferEmail(
    email: string,
    studentName: string,
    courseName: string,
    collegeName: string,
    admissionDetails: {
      registrationNumber: string;
      allotmentOrder: string;
      reportingDate: Date;
      feesAmount: number;
    },
  ): Promise<boolean> {
    return await this.sendMail({
      to: email,
      subject: `🎉 Congratulation! Admission Offer - ${courseName}`,
      template: 'admission-offer',
      context: {
        studentName,
        courseName,
        collegeName,
        ...admissionDetails,
        currentYear: new Date().getFullYear(),
      },
    });
  }
  // ============================================
  // NOTIFICATION EMAILS
  // ============================================
  /**
   * Send general notification
   */
  async sendNotificationEmail(
    email: string,
    recipientName: string,
    subject: string,
    message: string,
  ): Promise<boolean> {
    return await this.sendMail({
      to: email,
      subject,
      template: 'general-notification',
      context: {
        recipientName,
        message,
        currentYear: new Date().getFullYear(),
      },
    });
  }
  /**
   * Send OTP email
   */
  async sendOTPEmail(
    email: string,
    recipientName: string,
    otp: string,
    expiryMinutes: number = 10,
  ): Promise<boolean> {
    return await this.sendMail({
      to: email,
      subject: 'Your OTP Code - Admission Portal',
      template: 'otp-email',
      context: {
        recipientName,
        otp,
        expiryMinutes,
        currentYear: new Date().getFullYear(),
      },
    });
  }

  // ============================================
  // ADMIN NOTIFICATION EMAILS
  // ============================================

  /**
   * Send admin alert
   */
  async sendAdminAlert(
    subject: string,
    message: string,
    severity: 'low' | 'medium' | 'high' | 'critical',
  ): Promise<boolean> {
    const adminEmail = this.configService.get<string>('ADMIN_EMAIL');
    if (!adminEmail) {
      this.logger.warn('ADMIN EMAIL not set');
      return false;
    }
    return await this.sendMail({
      to: adminEmail,
      subject: `[${severity.toUpperCase}] ${subject}`,
      template: 'admin-alert',
      context: {
        subject,
        message,
        severity,
        timestamp: new Date(),
        currentYear: new Date().getFullYear(),
      },
    });
  }
  // ============================================
  // UTILITY METHODS
  // ============================================

  /**
   * Test email configuration
   */
  async testConnection(): Promise<boolean> {
    try {
      await this.transporter.verify();
      this.logger.log('Mail server connection test successful');
      return true;
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(
          `Mail server connection test failed:${error.message}`,
        );
      }
      return false;
    }
  }

  /**
   * Clear template cache
   */
  clearTemplateCache(): void {
    this.templateCache.clear();
    this.logger.log('Template cache cleared');
  }
}
