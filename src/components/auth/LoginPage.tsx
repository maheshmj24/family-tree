import { Button, Center, Stack, Text, Title } from '@mantine/core';

export function LoginPage() {
  function handleLogin() {
    window.location.href = '/.auth/login/github?post_login_redirect_uri=/';
  }

  return (
    <Center h='100vh'>
      <Stack align='center' gap='xl'>
        <Title order={2}>Family Tree</Title>
        <Text c='gray.6' ta='center' maw={400}>
          Sign in with your GitHub account to access your family tree.
        </Text>
        <Button size='lg' onClick={handleLogin}>
          Sign in with GitHub
        </Button>
      </Stack>
    </Center>
  );
}
