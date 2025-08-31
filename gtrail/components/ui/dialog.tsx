import * as React from "react"
import { Dialog as PaperDialog, Portal } from "react-native-paper"
import { X } from "lucide-react-native"
import { View, Pressable } from "react-native"

import { cn } from "../../lib/utils"

const Dialog = ({ visible, onDismiss, children }: { visible: boolean; onDismiss: () => void; children: React.ReactNode }) => (
  <Portal>
    <PaperDialog visible={visible} onDismiss={onDismiss} style={{ borderRadius: 12 }}>
      {children}
    </PaperDialog>
  </Portal>
)

const DialogTrigger = ({ children, onPress }: { children: React.ReactNode; onPress: () => void }) => (
  <Pressable onPress={onPress}>{children}</Pressable>
)

const DialogOverlay = ({ className }: { className?: string }) => (
  <View
    className={cn(
      "absolute inset-0 bg-black/60",
      className
    )}
  />
)

const DialogContent = ({ children }: { children: React.ReactNode }) => (
  <PaperDialog.Content>
    {children}
  </PaperDialog.Content>
)

const DialogHeader = ({ className, children }: { className?: string; children?: React.ReactNode }) => (
  <View className={cn("mb-2", className)}>
    {children}
  </View>
)

const DialogFooter = ({ className, children }: { className?: string; children?: React.ReactNode }) => (
  <View className={cn("mt-4 flex flex-row justify-end", className)}>
    {children}
  </View>
)

const DialogTitle = ({ children }: { children: React.ReactNode }) => (
  <PaperDialog.Title>{children}</PaperDialog.Title>
)

const DialogDescription = ({ children }: { children: React.ReactNode }) => (
  <PaperDialog.Content>
    <View className="text-gray-500">{children}</View>
  </PaperDialog.Content>
)

const DialogClose = ({ onPress }: { onPress: () => void }) => (
  <Pressable
    onPress={onPress}
    className="absolute right-3 top-3 p-2 rounded-full bg-gray-200"
  >
    <X size={18} />
  </Pressable>
)

export {
  Dialog,
  DialogTrigger,
  DialogOverlay,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
}
