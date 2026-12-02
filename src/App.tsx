import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import Task from "./components/Task/Task";
import SaveMenu from "./components/SaveMenu/SaveMenu";
import ConnectionMenu from "./components/ConnectionMenu/ConnectionMenu";
import type { ListType, TaskType, SavedList } from "./types/list";
import { createList, deleteList, getLists, updateList } from "./services/lists";
import { type User, onAuthStateChanged } from "firebase/auth";
import { auth } from "./lib/firebase";

type SaveStatus = "unsaved" | "saving" | "saved" | "error";

function App() {
  // State
  const [tasks, setTasks] = useState<TaskType[]>([]);

  const [taskError, setTaskError] = useState<string>("");
  const [listNameError, setListNameError] = useState<string>("");

  const [addInput, setAddInput] = useState<boolean>(false);
  const [listNameToInput, setListNameToInput] = useState<boolean>(false);

  const [listName, setListName] = useState("");

  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [saveLists, setSaveLists] = useState<SavedList[]>([]);
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [listType, setListType] = useState<ListType>("to-do");
  const [hasDraft, setHasDraft] = useState(false);

  const [listsLoading, setListsLoading] = useState(false);
  const [listsError, setListsError] = useState("");

  const [isChanging, setIsChanging] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("unsaved");
  const [saveError, setSaveError] = useState("");


  // Variables
  const content = useRef<HTMLInputElement | null>(null);
  const listNameInput = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveInFlightRef = useRef(false);
  const changeVersionRef = useRef(0);
  const saveHandlerRef = useRef<() => Promise<boolean>>(
    () => Promise.resolve(false),
  );

  // Functions
  const doneClickHandler = (index: number) => {
    const newTasks = [...tasks];
    newTasks[index].done = !tasks[index].done;
    setTasks(newTasks);
    markListAsChanged();
  };

  const removeTask = (index: number) => {
    const newTasks = [...tasks];
    newTasks.splice(index, 1);
    setTasks(newTasks);
    markListAsChanged();
  };

  const removeAllTasks = () => {
    setTasks([]);
    markListAsChanged();
  };

  const selectAllTasksHandler = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTasks = tasks.map((task) => ({
      ...task,
      done: e.target.checked,
    }));
    setTasks(newTasks);
    markListAsChanged();
  };

  const setNewTask = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    const value = content.current?.value.trim();

    if (!value) {
      setTaskError("Veuillez saisir une tache");
      return;
    }

    setTasks([...tasks, { content: value, done: false }]);
    markListAsChanged();
    setTaskError("");
  };

  const majTaskHandler = (index: number, content: string) => {
    const value = content.trim();
    const newTasks = [...tasks];
    newTasks[index] = { ...newTasks[index], content: value };
    setTasks(newTasks);
    markListAsChanged();
  };

  const setNewListName = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    const value = listNameInput.current?.value.trim();

    if (!value) {
      setListNameError("Veuillez saisir un nom de liste");
      return false;
    }

    if (value !== listName) {
      setListName(value);
      markListAsChanged();
    }
    setListNameError("");
    setSaveError("");

    return true;
  };

  const markListAsChanged = () => {
    changeVersionRef.current += 1;
    setSaveStatus("unsaved");
    setSaveError("");
    if (activeListId !== null) {
      setIsChanging(true);
    }
  };

  const handleSaveList = useCallback(async (): Promise<boolean> => {
    if (!user) {
      setSaveStatus("error");
      setSaveError("Connectez-vous pour enregistrer cette liste.");
      return false;
    }

    const trimmedName = listName.trim();
    if (!trimmedName) {
      setAddInput(true);
      setListNameError("Veuillez saisir un nom de liste avant de l’enregistrer.");
      setSaveStatus("error");
      setSaveError("Le nom de la liste est obligatoire.");
      return false;
    }

    if (saveInFlightRef.current) {
      setListsError("Une sauvegarde est déjà en cours. Veuillez patienter.");
      return false;
    }

    const uid = user.uid;
    const listId = activeListId;
    const savedTasks = tasks.map((task) => ({ ...task }));
    const savedType = listType;
    const versionAtStart = changeVersionRef.current;

    saveInFlightRef.current = true;
    setSaveStatus("saving");
    setSaveError("");
    setListsError("");

    try {
      let savedListId = listId;
      if (savedListId === null) {
        savedListId = await createList(uid, {
          name: trimmedName,
          type: savedType,
          tasks: savedTasks,
        });
        setActiveListId(savedListId);
        setHasDraft(false);
      } else {
        await updateList(uid, savedListId, {
          name: trimmedName,
          tasks: savedTasks,
        });
      }

      const refreshedLists = await getLists(uid);
      setSaveLists(refreshedLists);
      const changedDuringSave = changeVersionRef.current !== versionAtStart;
      setSaveStatus(changedDuringSave ? "unsaved" : "saved");
      setIsChanging(changedDuringSave);
      setSaveError("");
      return !changedDuringSave;
    } catch (error) {
      console.error("Erreur lors de l’enregistrement de la liste :", error);
      setSaveStatus("error");
      setSaveError("La liste n’a pas pu être enregistrée. Réessayez.");
      return false;
    } finally {
      saveInFlightRef.current = false;
      if (changeVersionRef.current !== versionAtStart) {
        setIsChanging(true);
        if (saveTimerRef.current !== null) {
          clearTimeout(saveTimerRef.current);
        }
        saveTimerRef.current = setTimeout(() => {
          void saveHandlerRef.current();
        }, 700);
      }
    }
  }, [activeListId, listName, listType, tasks, user]);

  saveHandlerRef.current = handleSaveList;

  const handleSelectList = async (listId: string) => {
    if (listId === activeListId) {
      return;
    }

    if (saveInFlightRef.current) {
      setListsError("Veuillez attendre la fin de la sauvegarde avant de changer de liste.");
      return;
    }

    if (saveTimerRef.current !== null) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    if (activeListId !== null && isChanging) {
      const saved = await handleSaveList();
      if (!saved) {
        return;
      }
    }

    const selectedList = saveLists.find((list) => list.id === listId);

    if (!selectedList) {
      setListsError("La liste sélectionnée est introuvable.");
      return;
    }

    if (selectedList.type !== "to-do" && selectedList.type !== "type2") {
      setListsError("Ce type de liste n’est pas encore pris en charge.");
      return;
    }

    setActiveListId(selectedList.id);
    setHasDraft(false);
    setListName(selectedList.name);
    setListType(selectedList.type);
    setTasks(selectedList.tasks);
    setListsError("");

    setIsChanging(false);
    setSaveStatus("saved");
    setSaveError("");
    changeVersionRef.current += 1;
  };

  const handleDeleteList = async (listId: string) => {
    if (!user) {
      setListsError("Connectez-vous pour supprimer une liste.");
      return;
    }
    if (saveInFlightRef.current) {
      setListsError("Veuillez attendre la fin de la sauvegarde avant de supprimer une liste.");
      return;
    }

    try {
      if (activeListId === listId && saveTimerRef.current !== null) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      await deleteList(user.uid, listId);
      setSaveLists((currentLists) =>
        currentLists.filter((list) => list.id !== listId),
      );

      if (activeListId === listId) {
        setActiveListId(null);
        setHasDraft(false);
        setListName("");
        setListType("to-do");
        setTasks([]);
        setIsChanging(false);
        setSaveStatus("unsaved");
        setSaveError("");
        changeVersionRef.current += 1;
      }

      setListsError("");
    } catch (error) {
      console.error("Erreur lors de la suppression de la liste :", error);
      setListsError("La liste n’a pas pu être supprimée.");
    }
  };

  const handleCreateDraft = async (type: ListType) => {
    if (saveInFlightRef.current) {
      setListsError("Veuillez attendre la fin de la sauvegarde avant de créer une liste.");
      return false;
    }

    if (activeListId !== null && isChanging) {
      const saved = await handleSaveList();
      if (!saved) {
        return false;
      }
    }

    if (saveTimerRef.current !== null) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    setActiveListId(null);
    setHasDraft(true);
    setListName("");
    setListType(type);
    setTasks([]);
    setListsError("");
    setTaskError("");
    setListNameError("");
    setIsChanging(false);
    setSaveStatus("unsaved");
    setSaveError("");
    changeVersionRef.current += 1;
    return true;
  };

  // Cycle
  useEffect(() => {
    content.current?.focus();
  }, []);

  useEffect(() => {
    listNameInput.current?.focus();
  }, [addInput, listNameToInput]);

  useEffect(() => {
  const unsubscribe = onAuthStateChanged(
    auth,
    (currentUser) => {
      setUser(currentUser);
      setIsAuthReady(true);
      setAuthError("");
      if (saveTimerRef.current !== null) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      setSaveLists([]);
      setActiveListId(null);
      setHasDraft(false);
      setListName("");
      setListType("to-do");
      setTasks([]);
      setIsChanging(false);
      setSaveStatus("unsaved");
      setSaveError("");
      changeVersionRef.current += 1;
    },
    (error) => {
      console.error("Erreur d'observation de l'authentification :", error);
      setAuthError("Impossible de vérifier la connexion.");
      setIsAuthReady(true);
    },
  );

  return unsubscribe;
}, []);

useEffect(() => {
  if (!isAuthReady) {
    return;
  }

  if (!user) {
    setSaveLists([]);
    setListsLoading(false);
    setListsError("");
    setActiveListId(null);
    return;
  }
  const uid = user.uid;
  let cancelled = false;

  async function loadUserLists() {
    setListsLoading(true);
    setListsError("");

    try {
      const lists = await getLists(uid);
      if (!cancelled) {
        setSaveLists(lists);
      }
    } catch (error) {
      console.error("Erreur lors du chargement des listes :", error);

      if (!cancelled) {
        setListsError("Impossible de charger les listes.");
      }
    } finally {
      if (!cancelled) {
        setListsLoading(false);
      }
    }
  }

  void loadUserLists();

  return () => {
    cancelled = true;
  }
}, [isAuthReady, user]);

  useEffect(() => {
    if (content.current) {
      content.current.value = "";
    }
  }, [tasks]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      const hasUnsubmittedTask = Boolean(content.current?.value.trim());
      const unsubmittedName = listNameInput.current?.value.trim();
      const hasUnsubmittedName =
        unsubmittedName !== undefined && unsubmittedName !== listName.trim();
      const hasUnsavedDraft =
        activeListId === null &&
        (hasDraft || Boolean(listName.trim()) || tasks.length > 0);
      const hasUnsavedSavedList =
        activeListId !== null &&
        (isChanging || saveStatus === "saving" || saveStatus === "error");

      if (
        !hasUnsavedDraft &&
        !hasUnsavedSavedList &&
        !hasUnsubmittedTask &&
        !hasUnsubmittedName
      ) {
        return;
      }

      event.preventDefault();
      event.returnValue =
        "Une liste n’est pas sauvegardée. Si vous rechargez la page, vos dernières modifications seront perdues.";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [
    activeListId,
    hasDraft,
    isChanging,
    listName,
    saveStatus,
    tasks.length,
  ]);

  useEffect(() => {
    if (!activeListId || !user || !isChanging) {
      return;
    }

    if (saveTimerRef.current !== null) {
      clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      void handleSaveList();
    }, 700);

    return () => {
      if (saveTimerRef.current !== null) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [activeListId, handleSaveList, isChanging, user]);

  // HTML
  return (
    <div className="App">
      <div className="sticky-header">
        <SaveMenu
          isAuthenticated={Boolean(user)}
          lists={saveLists}
          activeListId={activeListId}
          isLoading={listsLoading}
          error={listsError}
          onSelectList={handleSelectList}
          onDeleteList={handleDeleteList}
          onCreateDraft={handleCreateDraft}
        />
        <ConnectionMenu user={user} />
        <header>
          <span>Make a List</span>
        </header>
        <div className="add">
          <form
            onSubmit={(event) => {
              setNewTask(event);
            }}
          >
            <input
              type="text"
              placeholder="Que souhaitez-vous ajouter ?"
              ref={content}
              onChange={() => setTaskError("")}
            />
            <button type="submit">Ajouter</button>
          </form>

          {taskError && (
            <p style={{ color: "red", fontSize: "0.9rem", marginTop: "5px" }}>
              {taskError}
            </p>
          )}
        </div>
      </div>
      {!isAuthReady ? (
        <p>Vérification de la connexion…</p>
      ) : authError ? (
        <p role="alert">{authError}</p>
      ) : (
        <>
        <p className="list-type-badge">
          {listType === "to-do" ? "To-Do List" : listType}
        </p>
        {!listName &&
        (!addInput ? (
          <button
            type="button"
            onClick={() => setAddInput(!addInput)}
            className="btn-listName"
          >
            Ajouter un nom à cette liste
          </button>
        ) : (
          <div>
            <div className="addListName">
              <form onSubmit={(event) => setNewListName(event)}>
                <input
                  type="text"
                  placeholder="Nom de la liste"
                  ref={listNameInput}
                  className="list-name-input"
                  required
                  onChange={() => setListNameError("")}
                />
                <button className="btn-listName" type="submit">
                  Ajouter
                </button>
              </form>
            </div>
            {listNameError && (
              <p style={{ color: "red", fontSize: "0.9rem", marginTop: "5px" }}>
                {listNameError}
              </p>
            )}
          </div>
        ))}
      {listName && (
        <div className="list-name-container">
          {!listNameToInput ? (
            <div>
              <h2 className="list-name">{listName}</h2>
              <button
                type="button"
                className="list-name-action"
                aria-label="Modifier le nom de la liste"
                onClick={() => setListNameToInput(!listNameToInput)}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m16 5 3 3M4 20l4.5-1 11-11a2.12 2.12 0 0 0-3-3l-11 11L4 20Z" />
                </svg>
              </button>
            </div>
          ) : (
            <div className="addListName">
              <form
                onSubmit={(event) => {
                  const success = setNewListName(event);

                  if (success) {
                    setListNameToInput(false);
                  }
                }}
              >
                <input
                  type="text"
                  className="list-name-edit-input"
                  defaultValue={listName}
                  size={Math.max(listName.length, 1)}
                  ref={listNameInput}
                  required
                  onChange={() => setListNameError("")}
                />

                <button
                  type="submit"
                  className="list-name-action"
                  aria-label="valider le nouveau nom de la liste"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                </button>
              </form>
              {listNameError && (
                <p
                  style={{ color: "red", fontSize: "0.9rem", marginTop: "5px" }}
                >
                  {listNameError}
                </p>
              )}
            </div>
          )}
        </div>
      )}
      <div>
        <div className="task-actions">
          {tasks.length > 0 && (
            <label>
              <input
                type="checkbox"
                onChange={(e) => selectAllTasksHandler(e)}
              />
            </label>
          )}
          <button
            type="button"
            className="saveList"
            onClick={() => void handleSaveList()}
            disabled={saveStatus === "saving"}
            aria-label="Enregistrer la liste"
            title={saveStatus === "saving" ? "Enregistrement…" : "Enregistrer"}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
              <path d="M17 21v-8H7v8M7 3v5h8" />
            </svg>
          </button>
          {tasks.length > 0 && (
            <button
              type="button"
              className="clear-tasks"
              onClick={removeAllTasks}
              disabled={tasks.length === 0}
            >
              <svg
                xmlns="http://w3.org"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                <line x1="10" y1="11" x2="10" y2="17"></line>
                <line x1="14" y1="11" x2="14" y2="17"></line>
              </svg>
            </button>
          )}
        </div>
      </div>

      {saveStatus === "saving" && (
        <p className="save-status" role="status">Enregistrement…</p>
      )}
      {saveStatus === "saved" && (
        <p className="save-status" role="status">Liste enregistrée</p>
      )}
      {saveError && (
        <p className="save-error" role="alert">{saveError}</p>
      )}

      {tasks.map((task, index) => (
        <Task
          key={index}
          content={task.content}
          done={task.done}
          doneClicked={() => doneClickHandler(index)}
          remTask={() => removeTask(index)}
          majTask={(content) => majTaskHandler(index, content)}
        />
      ))}
      </>
      )}

    </div>
  );
}

export default App;
