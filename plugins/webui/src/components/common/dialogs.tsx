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
      maxHeight="92dvh"
      purpose="form"
      padding={6}
      aria-busy={busy}
    >
      <DialogHeader
        title={title}
        subtitle={description}
        onOpenChange={() => onClose()}
      />
      {/* Long forms (the resource editor runs past the viewport) need their own
          scroll region; the dialog clips at maxHeight and the modal locks page
          scrolling, so without this the submit buttons are unreachable. */}
      <div
        className="overflow-y-auto overscroll-contain"
        style={{ maxHeight: "calc(92dvh - 168px)" }}
      >
        {children}
      </div>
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
