import {
  AppShell,
  Button,
  Center,
  Container,
  Loader,
  Stack,
  Tabs,
  Text,
  Title,
} from '@mantine/core';
import {
  IconBinaryTree2,
  IconHierarchy3,
  IconUsers,
} from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { AuthGuard } from './components/auth/AuthGuard';
import { LogoutButton } from './components/auth/LogoutButton';
import InteractiveGraphTab from './components/network/InteractiveNetworkTab';
import PeopleTab from './components/people/PeopleTab';
import FocusViewTab from './components/tree/TreeViewTab';
import { isHostedMode } from './config/mode';
import {
  createNewProject,
  generateId,
  getLoadedFileName,
  initializeProject,
  resetFileHandle,
  saveProject as saveProjectLocal,
} from './db/storage';
import { PhotoProvider } from './hooks/usePhotoContext';
import { useStorage } from './hooks/useStorage';
import type { Person, ProjectData, Relationship } from './types/models';
import { preloadAllPhotos } from './utils/photo-loader';

export default function App() {
  return isHostedMode ? (
    <AuthGuard>
      <AppContent />
    </AuthGuard>
  ) : (
    <AppContent />
  );
}

function AppContent() {
  const storage = useStorage();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]); // For multi-selection
  const [project, setProject] = useState<ProjectData | null>(null);
  const [fileLoaded, setFileLoaded] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string | null>('people');
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (isHostedMode) {
        // In hosted mode, auto-load from GitHub
        setIsLoadingData(true);
        try {
          const data = await storage.loadProject();
          setProject(data);
          setFileLoaded(true);
          setFileName('GitHub');
          setLoadError(null);
        } catch (err) {
          setLoadError((err as Error).message);
          setProject(createNewProject());
          setFileLoaded(true);
          setFileName('GitHub (offline)');
        } finally {
          setIsLoadingData(false);
        }
      } else {
        // In local mode, require explicit folder selection
        setProject(createNewProject());
        setFileLoaded(false);
        setFileName(null);
      }
    })();
  }, []);

  async function saveProject(data: ProjectData): Promise<void> {
    if (isHostedMode) {
      await storage.saveProject(data);
    } else {
      await saveProjectLocal(data);
    }
  }

  async function commitProject(data: ProjectData): Promise<void> {
    await saveProject(data);
    setProject(data);
  }

  async function addPerson(person: Person) {
    const current = project ?? createNewProject();
    const updated: ProjectData = {
      ...current,
      people: [...current.people, person],
    };
    await commitProject(updated);
  }

  async function addRelationship(relationshipData: Omit<Relationship, 'id'>) {
    if (!project) return;

    const relationship: Relationship = {
      ...relationshipData,
      id: generateId(),
    };

    const updated: ProjectData = {
      ...project,
      relationships: [...project.relationships, relationship],
    };
    await commitProject(updated);
  }

  async function addRelationships(
    relationshipDataList: Omit<Relationship, 'id'>[],
  ) {
    if (!project) return;

    const relationships: Relationship[] = relationshipDataList.map((data) => ({
      ...data,
      id: generateId(),
    }));

    const updated: ProjectData = {
      ...project,
      relationships: [...project.relationships, ...relationships],
    };
    await commitProject(updated);
  }

  async function updatePerson(updatedPerson: Person): Promise<void> {
    if (!project) return;

    const updatedProject = {
      ...project,
      people: project.people.map((p) =>
        p.id === updatedPerson.id ? updatedPerson : p,
      ),
    };
    await commitProject(updatedProject);
  }

  async function deletePerson(personId: string): Promise<void> {
    if (!project) return;

    const deletedPerson = project.people.find(
      (person) => person.id === personId,
    );

    const updatedProject = {
      ...project,
      people: project.people.filter((p) => p.id !== personId),
      relationships: project.relationships.filter(
        (r) => r.fromId !== personId && r.toId !== personId,
      ),
    };
    await commitProject(updatedProject);

    const filename = deletedPerson?.avatar?.split('/').pop();
    if (filename) {
      try {
        await storage.deletePhoto(filename);
      } catch (error) {
        console.warn('Failed to clean up the deleted person photo:', error);
      }
    }
  }

  async function deleteRelationship(relationshipId: string): Promise<void> {
    if (!project) return;

    const updatedProject = {
      ...project,
      relationships: project.relationships.filter(
        (r) => r.id !== relationshipId,
      ),
    };
    await commitProject(updatedProject);
  }

  function selectPerson(personId: string) {
    setSelectedId(personId);
    setActiveTab('focus'); // Switch to tree view when selecting a person
  }

  function selectPersonWithoutTabChange(personId: string) {
    // Handle unselect (empty string) or regular selection
    setSelectedId(personId || null); // Only set selection, don't change tabs
  }

  function selectPersonInGraph(personId: string) {
    // Handle unselect (empty string) or regular selection
    setSelectedId(personId || null); // Only set selection, don't change tabs
  }

  function togglePersonSelection(personId: string) {
    setSelectedIds((prev) =>
      prev.includes(personId)
        ? prev.filter((id) => id !== personId)
        : [...prev, personId],
    );
  }

  function clearSelection() {
    setSelectedIds([]);
  }

  function selectAllPeople() {
    if (project) {
      setSelectedIds(project.people.map((p) => p.id));
    }
  }

  // Helper function for displaying folder name
  const getDisplayFileName = () => {
    if (!fileName) return '';
    const truncated = fileName.slice(0, 15);
    return fileName.length > 15 ? `${truncated}...` : truncated;
  };

  function renderHeaderActions() {
    if (isHostedMode) {
      return <LogoutButton />;
    }

    if (!fileLoaded) {
      return (
        <Text size='sm' c='gray.6'>
          No data loaded
        </Text>
      );
    }

    return (
      <>
        <Button
          onClick={async () => {
            try {
              resetFileHandle();
              const fileProject = await initializeProject();
              setProject(fileProject);
              setFileLoaded(true);
              setFileName(getLoadedFileName());
              await preloadAllPhotos(fileProject.people);
            } catch (err) {
              alert('Failed to change project: ' + (err as Error).message);
            }
          }}
          size='sm'
          variant='light'
          color='green'
        >
          📁 {getDisplayFileName()}
        </Button>
        <Button
          onClick={() => {
            resetFileHandle();
            setFileLoaded(false);
            setFileName(null);
          }}
          size='sm'
          variant='outline'
          color='gray'
        >
          Switch Folder
        </Button>
      </>
    );
  }

  function renderLoadedProject() {
    return (
      <>
        {activeTab === 'people' && project && (
          <div className='app-tab-content app-tab-content--column'>
            <PeopleTab
              project={project}
              onUpdatePerson={updatePerson}
              onDeletePerson={deletePerson}
              onAddPerson={addPerson}
              onAddRelationship={addRelationship}
              onAddRelationships={addRelationships}
              onDeleteRelationship={deleteRelationship}
              onSelectPerson={selectPersonWithoutTabChange}
              onFocusPerson={selectPerson}
              selectedIds={selectedIds}
              onToggleSelection={togglePersonSelection}
              onClearSelection={clearSelection}
              onSelectAll={selectAllPeople}
              selectedPersonId={selectedId}
            />
          </div>
        )}

        {activeTab === 'graph' && project && (
          <div className='app-tab-content'>
            <InteractiveGraphTab
              project={project}
              selectedPersonId={selectedId || undefined}
              onSelectPerson={selectPersonInGraph}
            />
          </div>
        )}

        {activeTab === 'focus' && project && (
          <div className='app-tab-content'>
            <FocusViewTab
              project={project}
              selectedPersonId={selectedId || undefined}
              onSelectPerson={selectPerson}
            />
          </div>
        )}
      </>
    );
  }

  function renderMainContent() {
    if (isLoadingData) {
      return (
        <Center className='app-content-height'>
          <Stack align='center' gap='md'>
            <Loader size='lg' />
            <Text c='gray.6'>Loading family tree...</Text>
          </Stack>
        </Center>
      );
    }

    if (loadError) {
      return (
        <Center className='app-content-height'>
          <Stack align='center' gap='md'>
            <Text c='red.6' fw={500}>
              Failed to load data
            </Text>
            <Text c='gray.6' size='sm'>
              {loadError}
            </Text>
            <Button onClick={() => window.location.reload()} variant='light'>
              Retry
            </Button>
          </Stack>
        </Center>
      );
    }

    if (fileLoaded) {
      return renderLoadedProject();
    }

    return (
      <Stack align='center' gap='xl' style={{ marginTop: '80px' }}>
        <Title order={2} ta='center' c='gray.6'>
          Welcome to Family Tree
        </Title>
        <Text size='lg' ta='center' c='gray.7' maw={600}>
          To get started, please select a folder for your family tree data.
        </Text>
        <Stack gap='sm' align='center'>
          <Text size='sm' ta='center' c='gray.6' maw={500}>
            • If the folder contains an existing <code>family-tree.json</code>,
            we'll load your data
          </Text>
          <Text size='sm' ta='center' c='gray.6' maw={500}>
            • If it's an empty folder, we'll create a new family tree with the
            necessary files
          </Text>
        </Stack>
        <Button
          onClick={async () => {
            try {
              const fileProject = await initializeProject();
              setProject(fileProject);
              setFileLoaded(true);
              setFileName(getLoadedFileName());
              await preloadAllPhotos(fileProject.people);
            } catch (err) {
              alert(
                'Failed to load family tree data: ' + (err as Error).message,
              );
            }
          }}
          size='lg'
          variant='filled'
        >
          📁 Select Family Tree Folder
        </Button>
      </Stack>
    );
  }

  return (
    <PhotoProvider>
      <AppShell
        header={{ height: { base: 104, sm: 60 } }}
        className='app-shell'
      >
        <AppShell.Header>
          <Container fluid className='app-header'>
            <div className='app-brand-nav'>
              <Title order={3} className='app-title'>
                Family Tree
              </Title>

              {fileLoaded && (
                <Tabs
                  value={activeTab}
                  onChange={setActiveTab}
                  variant='pills'
                  className='app-tabs'
                >
                  <Tabs.List>
                    <Tabs.Tab
                      value='people'
                      leftSection={<IconUsers size={14} />}
                    >
                      People
                    </Tabs.Tab>
                    <Tabs.Tab
                      value='graph'
                      leftSection={<IconBinaryTree2 size={14} />}
                    >
                      Network
                    </Tabs.Tab>
                    <Tabs.Tab
                      value='focus'
                      leftSection={<IconHierarchy3 size={14} />}
                    >
                      Tree View
                    </Tabs.Tab>
                  </Tabs.List>
                </Tabs>
              )}
            </div>

            <div className='app-search'>{renderHeaderActions()}</div>
          </Container>
        </AppShell.Header>

        <AppShell.Main className='app-main'>
          {renderMainContent()}
        </AppShell.Main>
      </AppShell>
    </PhotoProvider>
  );
}
