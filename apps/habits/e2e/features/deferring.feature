Feature: Putting a habit off
  A habit due today can be swiped left to put it off to another day this week. The row follows the finger and
  puts the habit off once it has gone 30% of the way; a shorter drag springs back.

  Background:
    Given I have the habit "Run" in "Fitness"
    And I add the habit "Swim" in "Fitness"
    And I do "Swim" 3 times a week
    And I add the habit "Bike" in "Fitness"
    And I do "Bike" 3 times a week

  Scenario: A short drag springs back
    When I drag the last habit due today 15% of the way left
    Then that habit springs back and is still due

  Scenario: A full swipe puts the habit off, or says why it can't be
    When I drag the last habit due today 40% of the way left
    Then that habit is put off, or I am told why it can't be
    And a put-off habit doesn't move when dragged

  Scenario: The habit's menu puts it off too
    When I open the menu for the last habit due today
    Then nothing on Today can be selected
    And I choose "Put off to later this week"
    Then that habit is put off, or I am told why it can't be
