import useStore from '../store/useStore'

// The Reminders switch in the sidebar and the phone "More" sheet.
export default function useRemindersToggle() {
  const remindersOn = useStore((s) => s.remindersOn)
  const setRemindersOn = useStore((s) => s.setRemindersOn)
  const showToast = useStore((s) => s.showToast)

  const toggle = async () => {
    try {
      await setRemindersOn(!remindersOn)
      showToast(remindersOn ? 'Reminders are off' : 'Reminders are on while Mochi is open')
    } catch (error) {
      showToast(error.message)
    }
  }

  return { remindersOn, toggle }
}
