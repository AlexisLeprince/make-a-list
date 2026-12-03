import { useEffect, useState } from "react";
import classes from "./ListTypeModal.module.css";
import type { ListType } from "../../types/list";

type ListTypeModalProps = {
  onCancel: () => void;
  onConfirm: (listType: ListType) => void;
};

export default function ListTypeModal({
  onCancel,
  onConfirm,
}: ListTypeModalProps) {
  const [selectedType, setSelectedType] = useState<ListType>("to-do");

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCancel();
      }
    };

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onCancel]);

  return (
    <div
      className={classes.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <section
        className={classes.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="list-type-title"
      >
        <h2 id="list-type-title">Quel type de liste voulez-vous créer ?</h2>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onConfirm(selectedType);
          }}
        >
          <fieldset className={classes.options}>
            <legend>Type de liste</legend>
            <label className={classes.option}>
              <input
                type="radio"
                name="listType"
                value="to-do"
                checked={selectedType === "to-do"}
                onChange={() => setSelectedType("to-do")}
              />
              <span>To-Do List</span>
            </label>
            <label className={classes.option}>
              <input
                type="radio"
                name="listType"
                value="type2"
                checked={selectedType === "type2"}
                onChange={() => setSelectedType("type2")}
              />
              <span>Type 2 List</span>
            </label>
          </fieldset>
          <div className={classes.actions}>
            <button
              type="button"
              className={classes.cancelButton}
              onClick={onCancel}
            >
              Annuler
            </button>
            <button type="submit" className={classes.confirmButton}>
              Créer la liste
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
