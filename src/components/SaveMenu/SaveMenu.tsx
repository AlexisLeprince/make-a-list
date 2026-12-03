import { useState } from "react";
import classes from "./SaveMenu.module.css";
import type { ListType, SavedList } from "../../types/list";
import ListTypeModal from "../ListTypeModal/ListTypeModal";

type SaveMenuProps = {
  isAuthenticated: boolean;
  lists: SavedList[];
  activeListId: string | null;
  isLoading: boolean;
  error: string;
  onSelectList: (listId: string) => void;
  onDeleteList: (listId: string) => void;
  onCreateDraft?: (listType: ListType) => boolean | Promise<boolean>;
}

export default function SaveMenu({
  isAuthenticated,
  lists,
  activeListId,
  isLoading,
  error,
  onSelectList,
  onDeleteList,
  onCreateDraft }: SaveMenuProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isClosing, setIsClosing] = useState<boolean>(false);
  const [isTypeModalOpen, setIsTypeModalOpen] = useState(false);

  const closeMenu = () => {
    setIsClosing(true);
  };

  const finishClosing = () => {
    if (isClosing) {
      setIsOpen(false);
      setIsClosing(false);
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          className={classes.menuButton}
          aria-label="Ouvrir le menu"
          aria-expanded={isOpen}
          aria-controls="save-menu"
          onClick={() => setIsOpen(true)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 6h18M3 12h18M3 18h18" />
          </svg>
        </button>
      )}

      {isOpen && (
        <>
          <button
            type="button"
            className={classes.backdrop}
            aria-label="Fermer le menu"
            onClick={closeMenu}
          />
          <aside
            id="save-menu"
            className={`${classes.panel} ${isClosing ? classes.closing : ""}`}
            aria-label="Menu"
            onAnimationEnd={finishClosing}
          >
            <div className={classes.menuHeader}>
              <h2>Mes listes</h2>
              <button
                type="button"
                className={classes.closeButton}
                aria-label="Fermer le menu"
                onClick={closeMenu}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
            <div className={classes.menuContent}>
              {onCreateDraft && isAuthenticated && (
                <button
                  type="button"
                  className={classes.createButton}
                  onClick={() => {
                    setIsTypeModalOpen(true);
                  }}
                >
                  Nouvelle liste
                </button>
              )}
              {!isAuthenticated ? (
                <p>Veuillez vous connecter pour voir vos listes sauvegardées</p>
              ) : isLoading ? (
                <p>Chargement de vos listes…</p>
              ) : error ? (
                <p role="alert">{error}</p>
              ) : lists.length === 0 ? (
                <p>Vous n’avez pas encore de liste enregistrée.</p>
              ) : (
                <ul className={classes.listItems}>
                  {lists.map((list) => (
                    <li className={classes.listItem} key={list.id}>
                      <button
                        type="button"
                        className={`${classes.listName} ${
                          list.id === activeListId ? classes.activeList : ""
                        }`}
                        aria-current={
                          list.id === activeListId ? "true" : undefined
                        }
                        onClick={() => {
                          onSelectList(list.id);
                          closeMenu();
                        }}
                      >
                        {list.name}
                      </button>
                      <button
                        type="button"
                        className={classes.deleteButton}
                        aria-label={`Supprimer la liste ${list.name}`}
                        onClick={() => onDeleteList(list.id)}
                      >
                        Supprimer
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </>
      )}
      {isTypeModalOpen && onCreateDraft && (
        <ListTypeModal
          onCancel={() => setIsTypeModalOpen(false)}
          onConfirm={async (listType) => {
            const created = await onCreateDraft(listType);
            if (!created) {
              return;
            }
            setIsTypeModalOpen(false);
            closeMenu();
          }}
        />
      )}
    </>
  );
}