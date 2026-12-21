import FlowDialog, { closeDialog } from "./FlowDialog.jsx";
import { FlowButton } from "./FlowMotion.jsx";

export default function RestartDialog({ onDismiss, onRestart }) {
  return (
    <FlowDialog
      className="restart-dialog"
      aria-labelledby="restart-title"
      aria-describedby="restart-description"
      onClose={event => event.currentTarget.returnValue === "restart" ? onRestart() : onDismiss()}
    >
      <h2 id="restart-title">Discard this project idea?</h2>
      <p id="restart-description">Starting over clears your unsaved idea and quiz answers from this tab.</p>
      <div className="restart-actions">
        <FlowButton type="button" className="btn btn--secondary"
          onClick={event => closeDialog(event.currentTarget.closest("dialog"))}>Keep my idea</FlowButton>
        <FlowButton type="button" className="btn btn--primary"
          onClick={event => closeDialog(event.currentTarget.closest("dialog"), "restart")}>Start over</FlowButton>
      </div>
    </FlowDialog>
  );
}
