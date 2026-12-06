Rails.application.routes.draw do
  # Define your application routes per the DSL in https://guides.rubyonrails.org/routing.html

  # Reveal health status on /up that returns 200 if the app boots with no exceptions, otherwise 500.
  # Can be used by load balancers and uptime monitors to verify that the app is live.
  get "up" => "rails/health#show", as: :rails_health_check

  # Render dynamic PWA files from app/views/pwa/* (remember to link manifest in application.html.erb)
  # get "manifest" => "rails/pwa#manifest", as: :pwa_manifest
  # get "service-worker" => "rails/pwa#service_worker", as: :pwa_service_worker

  # Defines the root path route ("/")
  root "alphabets#index"

  resources :alphabets, only: [ :index, :show ] do
    resources :letters, only: [ :show ]
    resources :games, only: [ :index ]

    namespace :games do
      resource :missing_letters, only: [ :show ]
      # Without `controller:` Rails would look for "find_deers".
      resource :find_deer, only: [ :show ], controller: "find_deer"
      resource :santa_post, only: [ :show ], controller: "santa_post"
    end
  end

  namespace :admin do
    root "dashboard#index"
    get "dashboard", to: "dashboard#index"

    resources :alphabets, only: [] do
      resources :letters, only: [ :show, :update ]
      resources :words, except: [ :index, :show ]
    end
    resources :pictures, only: [ :index, :new, :create, :destroy ]
  end
end
