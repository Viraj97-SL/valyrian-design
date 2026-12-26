// Ordinary shadcn-style code. Nothing here should be reported.
import { useId, useRef, useState } from "react";
import Marquee from "react-fast-marquee";
import { Html } from "@react-three/drei";
import { cn } from "@/lib/utils";

type Props = { animation: string; duration?: number };

export function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(
        "h-9 rounded-md border outline-none focus-visible:border-ring focus-visible:ring-[3px]",
        className
      )}
      {...props}
    />
  );
}

export function SignIn({ animation, duration = 300 }: Props) {
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (email.length > 3) { send({ email }); } }}>
      {/* The label is tied by a generated id. */}
      <label htmlFor={id}>Email</label>
      <input id={id} value={email} onChange={(e) => { if (e.target.value) { setEmail(e.target.value); } }} />
      <label htmlFor={`${id}-role`}>Role</label>
      <select id={`${id}-role`} onChange={(e) => pick({ role: e.target.value })}><option>Editor</option></select>
      <Label>Remember me <input type="checkbox" name="remember" /></Label>
      <input ref={file} type="file" accept="image/*" className="hidden" onChange={() => save()} />
      <input onChange={(e) => { if (e.target.value > 3) { run({ a: { b: 1 } }); } }} aria-label="Search" />
      <img
        src={avatar}
        onError={(e) => { if (e.currentTarget.width > 0) { set({ failed: true }); } }}
        className="size-10 rounded-full"
        alt={`Portrait of ${email}`}
      />
      <img {...imageProps} />
      <Marquee pauseOnHover play={false}>Harbour news</Marquee>
      <Html position={[0, 1, 0]}>Buoy</Html>
      <div className="overflow-hidden transition-colors" style={{ animation: "none", transition: `opacity ${duration}ms` }} data-a={animation} />
      <button type="submit">Sign in</button>
    </form>
  );
}
