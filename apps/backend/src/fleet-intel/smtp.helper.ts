import * as net from 'net';
import * as tls from 'tls';

export interface SmtpConfig {
  host: string;
  port: number;
  user?: string;
  pass?: string;
  from: string;
}

/**
 * Lightweight zero-dependency SMTP client supporting SSL/TLS (465) and plain/STARTTLS-optional (587/25).
 */
export async function sendSmtpMail(
  cfg: SmtpConfig,
  to: string,
  subject: string,
  body: string,
  attachmentName?: string,
  attachmentCsv?: string,
): Promise<void> {
  const secure = cfg.port === 465;
  const socket: net.Socket = secure
    ? tls.connect({ host: cfg.host, port: cfg.port, rejectUnauthorized: false })
    : net.connect({ host: cfg.host, port: cfg.port });

  socket.setTimeout(12000);

  const readResp = () =>
    new Promise<string>((resolve, reject) => {
      const onData = (buf: Buffer) => {
        const str = buf.toString('utf8');
        cleanup();
        resolve(str);
      };
      const onErr = (err: Error) => {
        cleanup();
        reject(err);
      };
      const onTimeout = () => {
        cleanup();
        reject(new Error('SMTP timeout'));
      };
      const cleanup = () => {
        socket.off('data', onData);
        socket.off('error', onErr);
        socket.off('timeout', onTimeout);
      };
      socket.on('data', onData);
      socket.on('error', onErr);
      socket.on('timeout', onTimeout);
    });

  const cmd = async (line: string, expectPrefix = '2') => {
    socket.write(`${line}\r\n`);
    const resp = await readResp();
    if (!resp.startsWith(expectPrefix) && !resp.startsWith('3')) {
      throw new Error(`SMTP error on "${line}": ${resp.trim()}`);
    }
    return resp;
  };

  try {
    await readResp(); // 220 banner
    await cmd(`EHLO sftmgps.local`);
    if (cfg.user && cfg.pass) {
      await cmd('AUTH LOGIN', '3');
      await cmd(Buffer.from(cfg.user).toString('base64'), '3');
      await cmd(Buffer.from(cfg.pass).toString('base64'), '2');
    }
    await cmd(`MAIL FROM:<${cfg.from}>`);
    await cmd(`RCPT TO:<${to}>`);
    await cmd('DATA', '3');

    const boundary = `----SFTM_${Date.now()}`;
    const lines = [
      `From: SFTMGPS Reports <${cfg.from}>`,
      `To: ${to}`,
      `Subject: ${subject}`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      `Content-Type: text/plain; charset=utf-8`,
      '',
      body,
    ];

    if (attachmentName && attachmentCsv !== undefined) {
      lines.push(
        `--${boundary}`,
        `Content-Type: text/csv; charset=utf-8; name="${attachmentName}"`,
        `Content-Disposition: attachment; filename="${attachmentName}"`,
        '',
        attachmentCsv,
      );
    }

    lines.push(`--${boundary}--`, '.');
    await cmd(lines.join('\r\n'));
    await cmd('QUIT');
  } finally {
    socket.destroy();
  }
}
