import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      position="bottom-right"
      offset={{ bottom: 100, right: 20 }}
      mobileOffset={{ top: 12, bottom: 76, left: 16, right: 16 }}
      // The button in a message is a thumb's size, not the library's 24px.
      toastOptions={{ classNames: { actionButton: "!h-10 !shrink-0 !rounded-full !px-4 !text-sm !font-semibold" } }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
