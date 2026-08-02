import {
  ActionIcon,
  Avatar,
  Box,
  Button,
  Card,
  Checkbox,
  Flex,
  Group,
  Modal,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { IconTrash, IconUpload, IconX } from '@tabler/icons-react';
import React, { useEffect, useState } from 'react';
import { usePhoto } from '../../hooks/usePhoto';
import { usePhotoContext } from '../../hooks/usePhotoContext';
import type { Person } from '../../types/models';
import { deletePhoto, forceReloadPhoto } from '../../utils/photo-loader';
import { PHOTO_CONFIG, PhotoProcessor } from '../../utils/photo-processor';
import { ImageCrop } from '../common/ImageCrop';

type Props = {
  onSubmit: (person: Person) => Promise<void>;
  initial?: Person | null;
  onCancel?: () => void;
  open?: boolean;
};

type ProcessedPhoto = {
  avatarPath?: string;
  uploadedAvatarPath?: string;
};

function validateRequiredFields(fullName: string, gender: string): boolean {
  if (!fullName.trim()) {
    alert('Please enter a full name');
    return false;
  }

  if (!gender) {
    alert('Please select a gender');
    return false;
  }

  return true;
}

async function deletePhotoWithWarning(path: string, warning: string) {
  try {
    await deletePhoto(path);
  } catch (error) {
    console.warn(warning, error);
  }
}

export default function PersonForm({
  onSubmit,
  initial,
  onCancel,
  open = true,
}: Readonly<Props>) {
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [gender, setGender] = useState<string>('');
  const [birthDate, setBirthDate] = useState('');
  const [deathDate, setDeathDate] = useState('');
  const [alive, setAlive] = useState<boolean>(true);
  const [notes, setNotes] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(
    undefined,
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCropModal, setShowCropModal] = useState(false);
  const [cropImageUrl, setCropImageUrl] = useState<string>('');

  // Use the photo hook to get the proper photo URL for existing avatars
  const { photoUrl } = usePhoto(initial?.avatar);

  // Get photo context for cache invalidation
  const { invalidatePhoto } = usePhotoContext();

  // Set the image data URL when photo loads
  useEffect(() => {
    if (photoUrl && !selectedFile) {
      setImageDataUrl(photoUrl);
    }
  }, [photoUrl, selectedFile]);

  // Reset form when modal opens for a new person
  useEffect(() => {
    if (open && !initial) {
      // Reset all form fields for new person
      setFullName('');
      setNickname('');
      setGender('');
      setBirthDate('');
      setDeathDate('');
      setAlive(true);
      setNotes('');
      setImageDataUrl(undefined);
      setSelectedFile(null);
      setIsSubmitting(false);
      setShowCropModal(false);
      setCropImageUrl('');
    } else if (open && initial) {
      // Set form fields when editing existing person
      setFullName(initial.fullName ?? initial.displayName ?? '');
      setNickname(initial.nickname ?? '');
      setGender(initial.gender ?? '');
      setBirthDate(initial.birthDate ?? '');
      setDeathDate(initial.deathDate ?? '');
      setAlive(initial.alive ?? true);
      setNotes(initial.notes ?? '');
    }
  }, [open, initial]);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Create image URL for crop modal
    const imageUrl = URL.createObjectURL(file);
    setCropImageUrl(imageUrl);
    setShowCropModal(true);
  };

  const handleCrop = (croppedBlob: Blob) => {
    // Create a File object from the cropped blob
    const croppedFile = new File([croppedBlob], 'cropped-image.jpg', {
      type: 'image/jpeg',
    });

    // Store the cropped file for processing during submit
    setSelectedFile(croppedFile);

    // Create preview from the cropped blob
    const reader = new FileReader();
    reader.onload = () => {
      setImageDataUrl(reader.result as string);
    };
    reader.readAsDataURL(croppedBlob);

    // Clean up the crop image URL
    if (cropImageUrl) {
      URL.revokeObjectURL(cropImageUrl);
      setCropImageUrl('');
    }
  };

  const handleCropCancel = () => {
    setShowCropModal(false);
    if (cropImageUrl) {
      URL.revokeObjectURL(cropImageUrl);
      setCropImageUrl('');
    }
  };

  const clearPhoto = () => {
    setImageDataUrl(undefined);
    setSelectedFile(null);
  };

  const deleteExistingPhoto = async () => {
    if (!initial?.avatar) return;

    setImageDataUrl(undefined);
    setSelectedFile(null);
  };

  const processSelectedPhoto = async (id: string): Promise<ProcessedPhoto> => {
    if (!selectedFile) {
      return {
        avatarPath: imageDataUrl ? initial?.avatar : undefined,
      };
    }

    const processor = new PhotoProcessor();
    const result = await processor.processUploadedFile(selectedFile, id);
    if (!result.success || !result.avatarPath) {
      console.error('Photo processing failed:', result.error);
      alert(`Photo processing failed: ${result.error}`);
      return { avatarPath: initial?.avatar };
    }

    if (initial?.avatar && initial.avatar !== result.avatarPath) {
      forceReloadPhoto(initial.avatar);
      invalidatePhoto(initial.avatar);
    }

    forceReloadPhoto(result.avatarPath);
    invalidatePhoto(result.avatarPath);
    return {
      avatarPath: result.avatarPath,
      uploadedAvatarPath: result.avatarPath,
    };
  };

  const createPerson = (id: string, avatarPath?: string): Person => {
    const now = new Date().toISOString();
    return {
      id,
      displayName: fullName || nickname || 'Unnamed',
      fullName: fullName || undefined,
      nickname: nickname || undefined,
      gender: gender as 'male' | 'female' | 'other',
      birthDate: birthDate || undefined,
      deathDate: alive ? undefined : deathDate || undefined,
      alive,
      notes: notes || undefined,
      avatar: avatarPath,
      createdAt: initial?.createdAt || now,
      updatedAt: now,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    let uploadedAvatarPath: string | undefined;

    try {
      if (!validateRequiredFields(fullName, gender)) {
        return;
      }

      const id = initial?.id || window.crypto.randomUUID();
      const processedPhoto = await processSelectedPhoto(id);
      uploadedAvatarPath = processedPhoto.uploadedAvatarPath;
      await onSubmit(createPerson(id, processedPhoto.avatarPath));
      uploadedAvatarPath = undefined;

      if (initial?.avatar && initial.avatar !== processedPhoto.avatarPath) {
        await deletePhotoWithWarning(
          initial.avatar,
          'Failed to clean up the previous photo:',
        );
      }
    } catch (error) {
      if (uploadedAvatarPath) {
        await deletePhotoWithWarning(
          uploadedAvatarPath,
          'Failed to clean up an uncommitted photo:',
        );
      }

      console.error('Form submission failed:', error);
      alert(
        `Form submission failed: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const photoRequirementsText = `Up to ${PHOTO_CONFIG.targetWidth}x${PHOTO_CONFIG.targetHeight}px, max ${PHOTO_CONFIG.maxOriginalSizeMB}MB, JPEG/PNG/WebP formats`;

  return (
    <Modal
      opened={open}
      onClose={onCancel || (() => {})}
      title={initial ? 'Edit Person' : 'Add New Person'}
      size='md'
      centered
    >
      <form onSubmit={handleSubmit}>
        <Stack gap='lg'>
          {/* Header with photo and primary info */}
          <Card withBorder>
            <Flex gap='md' align='flex-start'>
              {/* Photo section */}
              <Box style={{ flexShrink: 0 }}>
                <Stack gap='xs' align='center'>
                  <Tooltip
                    label={`Photo requirements: ${photoRequirementsText}`}
                    multiline
                  >
                    <Avatar
                      src={imageDataUrl}
                      size={80}
                      radius='md'
                      style={{ cursor: 'help' }}
                    >
                      {(fullName || nickname)
                        ?.split(' ')
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase() || '?'}
                    </Avatar>
                  </Tooltip>

                  <Group gap='xs'>
                    <input
                      id='person-image-input'
                      type='file'
                      accept='image/*'
                      onChange={handleFile}
                      hidden
                      aria-label='Upload photo'
                    />
                    <Tooltip label='Upload photo'>
                      <ActionIcon
                        variant='light'
                        size='sm'
                        onClick={() =>
                          document.getElementById('person-image-input')?.click()
                        }
                      >
                        <IconUpload size={14} />
                      </ActionIcon>
                    </Tooltip>

                    {imageDataUrl && (
                      <Tooltip label='Clear photo'>
                        <ActionIcon
                          variant='light'
                          color='gray'
                          size='sm'
                          onClick={clearPhoto}
                        >
                          <IconX size={14} />
                        </ActionIcon>
                      </Tooltip>
                    )}

                    {initial?.avatar && imageDataUrl === photoUrl && (
                      <Tooltip label='Delete photo permanently'>
                        <ActionIcon
                          variant='light'
                          color='red'
                          size='sm'
                          onClick={deleteExistingPhoto}
                        >
                          <IconTrash size={14} />
                        </ActionIcon>
                      </Tooltip>
                    )}
                  </Group>
                </Stack>
              </Box>

              {/* Primary info section */}
              <Box style={{ flex: 1 }}>
                <Stack gap='sm'>
                  <TextInput
                    label='Full Name'
                    value={fullName}
                    onChange={(e) => setFullName(e.currentTarget.value)}
                    required
                    placeholder='Complete name of the person'
                  />

                  <TextInput
                    label='Nickname'
                    value={nickname}
                    onChange={(e) => setNickname(e.currentTarget.value)}
                    placeholder='How they are commonly known'
                  />

                  <Select
                    label='Gender'
                    value={gender}
                    onChange={(value) => setGender(value || '')}
                    placeholder='Select gender'
                    data={[
                      { value: 'male', label: 'Male' },
                      { value: 'female', label: 'Female' },
                      { value: 'other', label: 'Other' },
                    ]}
                    required
                  />
                </Stack>
              </Box>
            </Flex>
          </Card>

          {/* Life Information */}
          <Card withBorder>
            <Card.Section withBorder inheritPadding py='sm'>
              <Text fw={600}>Life Information</Text>
            </Card.Section>
            <Card.Section inheritPadding py='md'>
              <Stack gap='sm'>
                <TextInput
                  label='Birth Date'
                  type='date'
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.currentTarget.value)}
                  description='Age will be calculated automatically from this'
                />

                <Checkbox
                  label='Person is alive'
                  checked={alive}
                  onChange={(e) => setAlive(e.currentTarget.checked)}
                />

                {!alive && (
                  <TextInput
                    label='Death Date'
                    type='date'
                    value={deathDate}
                    onChange={(e) => setDeathDate(e.currentTarget.value)}
                    description='Date of passing'
                  />
                )}
              </Stack>
            </Card.Section>
          </Card>

          {/* Additional Information */}
          <Card withBorder>
            <Card.Section withBorder inheritPadding py='sm'>
              <Text fw={600}>Additional Information</Text>
            </Card.Section>
            <Card.Section inheritPadding py='md'>
              <Textarea
                label='Notes'
                value={notes}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                  setNotes(e.currentTarget.value)
                }
                placeholder='Add any additional information about this person (residence, occupation, interests, etc.)'
                minRows={3}
                maxRows={6}
                autosize
              />
            </Card.Section>
          </Card>

          {/* Form actions */}
          <Group justify='flex-end' gap='sm'>
            {onCancel && (
              <Button variant='outline' onClick={onCancel}>
                Cancel
              </Button>
            )}
            <Button
              type='submit'
              loading={isSubmitting}
              disabled={!fullName.trim() || !gender}
            >
              {initial ? 'Update' : 'Add'} Person
            </Button>
          </Group>
        </Stack>
      </form>

      {/* Image Crop Modal */}
      <ImageCrop
        imageUrl={cropImageUrl}
        opened={showCropModal}
        onClose={handleCropCancel}
        onCrop={handleCrop}
        targetSize={PHOTO_CONFIG.targetWidth}
      />
    </Modal>
  );
}
