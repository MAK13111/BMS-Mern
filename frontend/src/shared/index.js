// Legacy wrappers (preserved for existing feature compatibility)
export { default as AppShell } from './components/AppShell/index.jsx';
export { default as Badge } from './components/Badge/index.jsx';
export { default as Button } from './components/Button/index.jsx';
export { default as ConfirmDialog } from './components/ConfirmDialog/index.jsx';
export { default as DateRangePicker } from './components/DateRangePicker/index.jsx';
export { default as EmptyState } from './components/EmptyState/index.jsx';
export { default as Input } from './components/Input/index.jsx';
export { default as Modal } from './components/Modal/index.jsx';
export { default as Select } from './components/Select/index.jsx';
export { default as Skeleton } from './components/Skeleton/index.jsx';
export { default as Table } from './components/Table/index.jsx';

// Vastraa UI Primitives & BMS Components
export { Button as UiButton, buttonVariants } from './ui/button.jsx';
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
} from './ui/dialog.jsx';
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu.jsx';
export { Input as UiInput, Textarea as UiTextarea } from './ui/input.jsx';
export { Label } from './ui/label.jsx';
export { Popover, PopoverAnchor, PopoverClose, PopoverContent, PopoverTrigger } from './ui/popover.jsx';
export {
  Select as UiSelect,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from './ui/select.jsx';
export { Separator } from './ui/separator.jsx';
export { Skeleton as UiSkeleton } from './ui/skeleton.jsx';
export { Switch } from './ui/switch.jsx';
export { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs.jsx';
export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip.jsx';

export { BarcodeInput } from './components/barcode-input.jsx';
export { BrandMark } from './components/brand-mark.jsx';
export { ChartCard } from './components/chart-card.jsx';
export { ConfirmDialog as VastraaConfirmDialog } from './components/confirm-dialog.jsx';
export { DataTable } from './components/data-table.jsx';
export {
  DATE_PRESETS,
  DateRangePicker as VastraaDateRangePicker,
  describeRange,
  getPresetRange,
} from './components/date-range-picker.jsx';
export { EmptyState as VastraaEmptyState } from './components/empty-state.jsx';
export { KpiCard } from './components/kpi-card.jsx';
export { Modal as VastraaModal } from './components/modal.jsx';
export { PageHeader } from './components/page-header.jsx';
export { SearchBox } from './components/search-box.jsx';
export { StatusChip, statusToneFor } from './components/status-chip.jsx';

export { ToastProvider, useToast } from './toast/ToastProvider.jsx';
export { SHOP_INFO } from './mock/shop.js';
export * from './lib/utils.js';
