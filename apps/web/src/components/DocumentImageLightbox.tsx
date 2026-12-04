import { IconX } from "@tabler/icons-react";
import { Modal, useModalClose } from "./Modal";

type DocumentImageLightboxProps = {
  url: string;
  name: string;
  onClose: () => void;
};

function DocumentImageLightboxBody(props: { url: string; name: string }) {
  const requestClose = useModalClose();

  return (
    <>
      <button
        type="button"
        onClick={requestClose}
        className="fixed top-4 right-4 z-[51] inline-flex h-9 items-center gap-1.5 rounded border border-outline-variant bg-surface px-3 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
      >
        <IconX size={18} stroke={1.75} />
        Schließen
      </button>
      <img
        src={props.url}
        alt={props.name}
        className="max-h-[min(100vh-2rem,56rem)] max-w-[min(100vw-2rem,72rem)] object-contain shadow-lg"
      />
    </>
  );
}

export function DocumentImageLightbox(props: DocumentImageLightboxProps) {
  return (
    <Modal
      onClose={props.onClose}
      label={props.name}
      contentClassName="relative flex max-h-full max-w-full items-center justify-center"
    >
      <DocumentImageLightboxBody url={props.url} name={props.name} />
    </Modal>
  );
}
