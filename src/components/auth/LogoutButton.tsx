import { Button } from '@mantine/core';

export function LogoutButton() {
  function handleLogout() {
    window.location.href = '/.auth/logout?post_logout_redirect_uri=/';
  }

  return (
    <Button size='sm' variant='subtle' color='gray' onClick={handleLogout}>
      Log out
    </Button>
  );
}
