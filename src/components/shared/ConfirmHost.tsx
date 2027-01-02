import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { answerConfirm, useConfirmState } from "@/lib/confirm";

/** Renders the dialog behind `confirmAction()`. Mounted once, in App.tsx. */
const ConfirmHost = () => {
  const { open, options } = useConfirmState();
  if (!options) return null;
  return (
    <ConfirmDialog
      {...options}
      open={open}
      onConfirm={() => answerConfirm(true)}
      onOpenChange={(next) => {
        if (!next) answerConfirm(false);
      }}
    />
  );
};

export default ConfirmHost;
