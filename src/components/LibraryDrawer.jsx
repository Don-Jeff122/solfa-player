import Overlay from './Overlay.jsx'
import SavedSheets from './SavedSheets.jsx'

export default function LibraryDrawer({ open, onClose, ...libraryProps }) {
  return (
    <Overlay
      open={open}
      title="Sheet library"
      subtitle="Saved in this browser · load, rename, back up or clear out sheets"
      onClose={onClose}
      variant="drawer"
      className="library-drawer-overlay"
    >
      <SavedSheets embedded {...libraryProps} />
    </Overlay>
  )
}
