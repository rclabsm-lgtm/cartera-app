import { signIn } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";

export default function Login() {
  return (
    <div className="mx-auto max-w-sm py-20">
      <h1 className="text-center text-[32px] font-semibold tracking-tight">Cartera</h1>
      <p className="mt-2 text-center text-[14px] text-muted">Te enviamos un enlace para entrar, sin contraseña.</p>
      <ActionForm action={signIn} submit="Enviar enlace" className="mt-10">
        <input type="email" name="email" required autoComplete="email" placeholder="tu@email.com" className="field" />
      </ActionForm>
    </div>
  );
}
