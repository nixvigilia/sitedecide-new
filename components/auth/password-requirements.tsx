"use client";

import { PASSWORD_RULES } from "@/lib/auth/credentials";

export function PasswordRequirements({ password }: { password: string }) {
  return (
    <ul className="grid gap-1 text-[12px] leading-[18px] text-[#475569]">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <li className={met ? "text-[#15803d]" : undefined} key={rule.id}>
            {met ? "✓" : "○"} {rule.label}
          </li>
        );
      })}
    </ul>
  );
}
