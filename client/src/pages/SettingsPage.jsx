import { useEffect, useState } from 'react';
import * as admin from '../services/adminService.js';
import { useAuth } from '../hooks/useAuth.jsx';
import AdminLayout from '../components/admin/AdminLayout.jsx';
import RestaurantSettings from '../components/admin/RestaurantSettings.jsx';
import QrCard from '../components/admin/QrCard.jsx';
import TeamManager from '../components/admin/TeamManager.jsx';
import LoadingSpinner from '../components/shared/LoadingSpinner.jsx';

export default function SettingsPage() {
  const { user, refresh } = useAuth();
  const [restaurant, setRestaurant] = useState(null);
  const [error, setError] = useState('');
  const isOwner = user?.role === 'owner';

  useEffect(() => {
    admin.getRestaurant().then(setRestaurant).catch((err) => setError(err.message));
  }, []);

  function onSaved(saved) {
    setRestaurant(saved);
    refresh(); // name/slug/logo shown in the shell
  }

  return (
    <AdminLayout title="Ajustes">
      {error && <p role="alert" className="text-danger">{error}</p>}
      {!restaurant && !error && <LoadingSpinner />}
      {restaurant && (
        <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
          <RestaurantSettings key={restaurant.id} restaurant={restaurant} onSaved={onSaved} canEdit={isOwner} />
          <div className="space-y-6">
            <QrCard restaurant={restaurant} />
            {isOwner && <TeamManager currentUserId={user.id} />}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
