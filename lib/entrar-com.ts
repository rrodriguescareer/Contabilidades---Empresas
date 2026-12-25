'use server';
import { redirect } from 'next/navigation';

/** Entrar com o Google ou a Apple. Ainda sem credenciais em nenhum dos dois
    (ver lib/fornecedores.ts), por isso o botão nem aparece. */
export async function entrarCom(_: FormData) {
  redirect('/entrar?erro=' + encodeURIComponent('A entrada com Google ou Apple ainda não está disponível.'));
}
