import { BotaoTema, Logo } from "@/componentes/basicos";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between p-4 sm:px-8"><Logo /><BotaoTema /></header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pb-20">{children}</main>
    </div>
  );
}
