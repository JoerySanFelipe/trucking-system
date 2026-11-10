import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface SendPinResetEmailParams {
  userName: string;
  userEmail: string;
  resetLink: string;
}

@Injectable({
  providedIn: 'root'
})
export class EmailService {
  private readonly apiUrl = 'https://api.emailjs.com/api/v1.0/email/send';

  async sendPinResetEmail(params: SendPinResetEmailParams): Promise<{ success: boolean; error?: string }> {
    const config = environment.emailjs;
    if (!config?.serviceId || !config?.templateId || !config?.publicKey) {
      console.warn('[EmailService] EmailJS configuration is missing.');
      return { success: false, error: 'Email service is not configured.' };
    }

    try {
      const payload = {
        service_id: config.serviceId,
        template_id: config.templateId,
        user_id: config.publicKey,
        accessToken: config.privateKey,
        template_params: {
          to_email: params.userEmail,
          email: params.userEmail,
          user_email: params.userEmail,
          recipient: params.userEmail,
          user_name: params.userName,
          to_name: params.userName,
          reset_link: params.resetLink,
          link: params.resetLink
        }
      };

      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[EmailService] Failed to send email via EmailJS:', response.status, errorText);
        return { success: false, error: `Email dispatch failed: ${errorText || response.statusText}` };
      }

      return { success: true };
    } catch (err: any) {
      console.error('[EmailService] Network error dispatching email:', err);
      return { success: false, error: err?.message || 'Network error sending email.' };
    }
  }
}

