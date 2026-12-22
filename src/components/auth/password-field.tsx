"use client";

import { useState, type ComponentProps } from "react";
import { TextField } from "@/components/ui/text-field";

export function PasswordField(props: Omit<ComponentProps<typeof TextField>, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <TextField {...props} type={visible ? "text" : "password"} />
      <button
        type="button"
        aria-controls={props.id}
        aria-label={`${visible ? "Hide" : "Show"} ${props.label.toLowerCase()}`}
        className="absolute -top-1 right-0 px-1 py-1 text-sm font-medium text-accent hover:underline"
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}
