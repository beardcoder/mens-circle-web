import { island } from '@components/shared/island'
import Button from '@components/site/ui/Button'

function PrintButton() {
  return (
    <Button size="sm" onClick={() => print()}>
      Drucken oder als PDF sichern
    </Button>
  )
}

export default island('PrintButton', PrintButton)
