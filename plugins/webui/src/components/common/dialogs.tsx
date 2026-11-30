import type { ReactNode } from "react";
import { useI18n } from "@/i18n";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";

export function EditorDialog({
  open,
  title,
  description,
  busy,
  onClose,
  children,
  width = 760,
}: {
  open: boolean;
  title: string;
  description: string;
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
  width?: number;
}) {
  return (
    <Dialog
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      width={width}
      maxHeight="90dvh"
      purpose="form"
      padding={6}
      aria-busy={busy}
    >
      <DialogHeader
        title={title}
        subtitle={description}
        onOpenChange={() => onClose()}
      />
      {children}
    </Dialog>
  );
}

export function DeleteDialog({
  open,
  title,
  description,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  busy?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useI18n();
  return (
    <AlertDialog
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={title}
      description={description}
      actionLabel={t("common.delete")}
      cancelLabel={t("common.cancel")}
      onAction={onConfirm}
      isActionLoading={busy}
    />
  );
}
