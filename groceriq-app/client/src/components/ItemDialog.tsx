import { useEffect, useRef } from "react";
import type { PantryItem } from "../api/types";
import ItemForm from "./ItemForm";

type Props = {
  open: boolean;
  item: PantryItem | null;
  onClose: () => void;
  onSaved: () => void;
};

export default function ItemDialog({ open, item, onClose, onSaved }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  // Sync our "open" state with the browser's native dialog
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="dialog"
      onClose={onClose} // fires on Esc as well
      onClick={(e) => {
        // a click on the dark backdrop targets the dialog element itself
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && (
        <ItemForm
          key={item?.id ?? "new"}
          item={item}
          onCancel={onClose}
          onSaved={onSaved}
        />
      )}
    </dialog>
  );
}