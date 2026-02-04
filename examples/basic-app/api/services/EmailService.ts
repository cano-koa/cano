import Nodemailer from 'nodemailer';

declare const cano: {
  log: {
    error(...args: unknown[]): void;
  };
};

interface SendPasswordParams {
  to: string;
  subject?: string;
  name: string;
  password: string;
}

class EmailService {
  private transporter: Nodemailer.Transporter;

  constructor() {
    this.transporter = Nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.PASSWORD_USER,
      },
    });
  }

  sendNewPassword({ to, subject = 'Solicitud de nueva contraseña', name, password }: SendPasswordParams) {
    const mailOptions = {
      from: process.env.FROM_MAIL,
      to,
      subject,
      html: `<p>Hola ${name}, esta es tu nueva contraseña: <b>${password}</b></p>`,
    };
    return new Promise<Nodemailer.SentMessageInfo>((resolve, reject) => {
      this.transporter.sendMail(mailOptions, (error, info) => {
        if (error) {
          cano.log.error(error);
          reject(error);
        } else {
          console.log('Message sent: %s', info.messageId);
          resolve(info);
        }
      });
    });
  }
}

export default EmailService;
