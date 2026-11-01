Feature: A server restart goes unnoticed
  A deploy restarts the server while the page is open. The page keeps what it shows, keeps working on the
  phone, and sends what changed once the server is back, without reloading or flashing another screen.

  Background:
    Given I have the habit "Vitamins" in "Health"

  Scenario: The page stays as it is through a restart and syncs afterwards
    When I keep watching the page
    And the server restarts
    And I tap "Vitamins"
    Then "Vitamins" is done
    And the server stores the phone's "v1.EntryRecorded"
    And the page never reloaded or left Today

  Scenario: Coming back to the page after a restart changes nothing
    When I keep watching the page
    And the server restarts
    And I come back to the page
    Then the page never reloaded or left Today

  Scenario: A deploy with a new build loads while the page is hidden, never in front of me
    When a new build is deployed
    And I keep watching the page
    And I come back to the page
    Then the page never reloaded or left Today
    When I leave the page after a deploy
    Then the page runs the new build
