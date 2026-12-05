import nodemailer from "nodemailer";

export interface Mensagem {
  para: string;
  assunto: string;
  texto: string;
}

/** Envia um e-mail. Nos testes, uma versão falsa guarda as mensagens. */
export type EnviarEmail = (mensagem: Mensagem) => Promise<void>;

/**
 * Envio por SMTP. No ambiente local vai para o Mailpit (caixa em http://localhost:8025);
 * em produção, para o serviço de e-mail escolhido (pendência do dono).
 */
export function criarEnvioSmtp(url: string, remetente: string): EnviarEmail {
  const transporte = nodemailer.createTransport(url);
  return async ({ para, assunto, texto }) => {
    await transporte.sendMail({ from: remetente, to: para, subject: assunto, text: texto });
  };
}
