"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { cn } from "cn"
import { XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { useIsMobile } from "@/lib/use-is-mobile"

/**
 * Dialogs stay centered modals on desktop and become shadcn bottom drawers
 * below the panel's `lg` breakpoint. Both modes share the same public API so
 * every caller keeps working without duplicating markup.
 */
const MobileContext = React.createContext(false)

type DialogProps = {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children?: React.ReactNode
}

function Dialog({ open, onOpenChange, children }: DialogProps) {
  const isMobile = useIsMobile()

  return (
    <MobileContext.Provider value={isMobile}>
      {isMobile ? (
        <Drawer open={open} onOpenChange={onOpenChange}>
          {children}
        </Drawer>
      ) : (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
          {children}
        </DialogPrimitive.Root>
      )}
    </MobileContext.Provider>
  )
}

type DialogTriggerProps = {
  render?: React.ReactElement
  children?: React.ReactNode
}

function DialogTrigger({ render, children }: DialogTriggerProps) {
  const isMobile = React.useContext(MobileContext)

  if (isMobile) {
    return (
      <DrawerTrigger asChild={Boolean(render)}>
        {render ?? children}
      </DrawerTrigger>
    )
  }

  return <DialogPrimitive.Trigger render={render}>{children}</DialogPrimitive.Trigger>
}

type DialogCloseProps = {
  render?: React.ReactElement
  children?: React.ReactNode
}

function DialogClose({ render, children }: DialogCloseProps) {
  const isMobile = React.useContext(MobileContext)

  if (isMobile) {
    return (
      <DrawerClose asChild={Boolean(render)}>{render ?? children}</DrawerClose>
    )
  }

  return <DialogPrimitive.Close render={render}>{children}</DialogPrimitive.Close>
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/35 duration-100 supports-backdrop-filter:backdrop-blur-sm data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

type DialogContentProps = React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  dir,
  ...props
}: DialogContentProps) {
  const isMobile = React.useContext(MobileContext)

  if (isMobile) {
    return (
      <DrawerContent
        dir={dir}
        className={cn(
          "max-h-[92dvh] gap-5 overflow-y-auto overscroll-contain bg-popover p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-sm text-popover-foreground data-[vaul-drawer-direction=bottom]:max-h-[92dvh] data-[vaul-drawer-direction=bottom]:rounded-t-2xl sm:p-6",
          className,
          "mx-auto w-full max-w-none rounded-b-none sm:max-w-none"
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DrawerClose asChild>
            <Button
              variant="ghost"
              className="absolute end-4 top-4 bg-secondary"
              size="icon-sm"
            >
              <XIcon />
              <span className="sr-only">Close</span>
            </Button>
          </DrawerClose>
        )}
      </DrawerContent>
    )
  }

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          "fixed start-1/2 top-1/2 z-50 grid w-full max-w-[calc(100%-1rem)] -translate-x-1/2 -translate-y-1/2 gap-5 rounded-2xl bg-popover p-4 text-sm text-popover-foreground shadow-2xl ring-1 ring-foreground/5 duration-100 outline-none sm:max-w-md sm:p-6 rtl:translate-x-1/2 dark:ring-foreground/10 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={
              <Button
                variant="ghost"
                className="absolute end-4 top-4 bg-secondary"
                size="icon-sm"
              />
            }
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1.5", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: React.ComponentProps<"h2">) {
  const isMobile = React.useContext(MobileContext)

  if (isMobile) {
    return (
      <DrawerTitle
        className={cn(
          "font-heading text-base leading-none font-medium",
          className
        )}
        {...props}
      />
    )
  }

  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-base leading-none font-medium",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({ className, ...props }: React.ComponentProps<"p">) {
  const isMobile = React.useContext(MobileContext)

  if (isMobile) {
    return (
      <DrawerDescription
        className={cn("text-sm text-muted-foreground", className)}
        {...props}
      />
    )
  }

  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
