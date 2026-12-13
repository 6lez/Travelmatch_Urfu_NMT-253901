import VariantCard from '../VariantCard/VariantCard.jsx'

function VariantList({
  variants = [],
  selectedIds = [],
  savedIds = [],
  selectedVariantId = null,
  peopleCount = 0,
  budgetPerPerson = 0,
  onToggleSelect,
  onSave,
  onOpen,
}) {
  if (!variants.length) return null

  return (
    <div className="offgrid">
      {variants.map((variant) => (
        <VariantCard
          key={variant.id}
          variant={variant}
          peopleCount={peopleCount}
          budgetPerPerson={budgetPerPerson}
          inCompare={selectedIds.includes(variant.id)}
          saved={savedIds.includes(variant.id)}
          isSelected={selectedVariantId === variant.id}
          onSelect={onToggleSelect}
          onSave={onSave}
          onOpen={onOpen}
        />
      ))}
    </div>
  )
}

export default VariantList
