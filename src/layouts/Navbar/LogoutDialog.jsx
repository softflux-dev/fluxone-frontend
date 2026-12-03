import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogCancelButton,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

// Pop-up shown when the user clicks "Logout" in the user menu.
// User chooses: log out from this device only, or from all devices.
// No logout logic here: the existing handlers are passed in as props.
export function LogoutDialog({ open, onOpenChange, onLogout, onLogoutAll }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
         <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Log out</DialogTitle>
          <DialogDescription>
            Do you want to log out from this device only, or from all devices?
          </DialogDescription>
        </DialogHeader>

               
        <div className="flex flex-row items-center justify-center gap-6">
          <Button variant="brand" onClick={onLogout} className="h-9 px-4 text-sm whitespace-nowrap">
            Logout from this device
          </Button>
          <Button onClick={onLogoutAll} className="h-9 px-4 text-sm whitespace-nowrap">
            Logout from all devices
          </Button>
        </div>

        <DialogFooter className="sm:justify-center">
          <DialogCancelButton className="h-9 px-5 text-sm" />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}